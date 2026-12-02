"""
Authentication serializers — flat classes.
"""
from django.contrib.auth import authenticate
from django.utils import timezone
from datetime import timedelta
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from django.conf import settings

from .models import CompanyLogo, UserAccount, Employee, Role, UserActiveSession, AuthAuditLog


# ------------------------------------------------------------------------------
# ROLE
# ------------------------------------------------------------------------------

class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ['id', 'role_name', 'code', 'description', 'level', 'is_active']
        read_only_fields = ['id']


# ------------------------------------------------------------------------------
# EMPLOYEE (minimal — for auth context)
# ------------------------------------------------------------------------------

class EmployeeMiniSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    department_name = serializers.SerializerMethodField()
    position_title = serializers.CharField(
        source='position.title', read_only=True, default=None
    )

    class Meta:
        model = Employee
        fields = [
            'id', 'employee_id', 'full_name',
            'first_name', 'last_name', 'official_email',
            'status', 'date_of_joining',
            'department_name', 'position_title',
        ]
        read_only_fields = fields

    def get_department_name(self, obj):
        department = obj.department or obj.structure_location
        return department.name if department else None
        
    

# ------------------------------------------------------------------------------
# USER PROFILE (for /me endpoint)
# ------------------------------------------------------------------------------

class UserProfileSerializer(serializers.ModelSerializer):
    employee = EmployeeMiniSerializer(read_only=True)
    roles = RoleSerializer(many=True, read_only=True)
    role_codes = serializers.SerializerMethodField()

    class Meta:
        model = UserAccount
        fields = [
            'id', 'username', 'email',
            'is_ldap_user', 'mfa_enabled',
            'is_active', 'last_login',
            'employee', 'roles', 'role_codes',
        ]
        read_only_fields = fields

    def get_role_codes(self, obj):
        return obj.get_role_codes()


# ------------------------------------------------------------------------------
# LOGIN
# ------------------------------------------------------------------------------

class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField(required=True)                         
    password = serializers.CharField(required=True, write_only=True, style={'input_type': 'password'})
    device_id = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        email = attrs.get('email')                                        
        password = attrs.get('password')
        request = self.context.get('request')

        # Try to load user by email
        try:
            user = UserAccount.objects.get(email__iexact=email)           
        except UserAccount.DoesNotExist:
            user = None

        # Check lockout
        if user and user.is_locked_out:
            if user.locked_until and user.locked_until > timezone.now():
                raise serializers.ValidationError({
                    'detail': f'Account locked. Try again after {user.locked_until.strftime("%Y-%m-%d %H:%M:%S")}.'
                })
            else:
                user.is_locked_out = False
                user.failed_login_attempts = 0
                user.locked_until = None
                user.save(update_fields=['is_locked_out', 'failed_login_attempts', 'locked_until'])

        # Authenticate using email as the username field
        auth_user = authenticate(request=request, username=email, password=password)  # ← username=email

        if auth_user is None:
            if user:
                user.failed_login_attempts += 1
                max_attempts = getattr(settings, 'MAX_LOGIN_ATTEMPTS', 5)
                if user.failed_login_attempts >= max_attempts:
                    user.is_locked_out = True
                    user.locked_until = timezone.now() + timedelta(
                        minutes=getattr(settings, 'LOGIN_LOCKOUT_DURATION_MINUTES', 30)
                    )
                user.save(update_fields=['failed_login_attempts', 'is_locked_out', 'locked_until'])

                AuthAuditLog.objects.create(
                    user=user,
                    username_attempted=email,                             
                    event_type='LOGIN_FAILED',
                    ip_address=self._get_ip(request),
                    user_agent=self._get_ua(request),
                    details={'reason': 'invalid_password', 'attempts': user.failed_login_attempts},
                )
            else:
                AuthAuditLog.objects.create(
                    username_attempted=email,                              
                    event_type='LOGIN_FAILED',
                    ip_address=self._get_ip(request),
                    user_agent=self._get_ua(request),
                    details={'reason': 'user_not_found'},
                )
            raise serializers.ValidationError({'detail': 'Invalid email or password.'})  

        if not auth_user.is_active:
            raise serializers.ValidationError({'detail': 'Account is disabled.'})

        # Reset counters on success
        auth_user.failed_login_attempts = 0
        auth_user.is_locked_out = False
        auth_user.locked_until = None
        auth_user.last_login = timezone.now()
        auth_user.last_login_ip = self._get_ip(request)
        auth_user.save(update_fields=[
            'failed_login_attempts', 'is_locked_out', 'locked_until',
            'last_login', 'last_login_ip',
        ])

        attrs['user'] = auth_user
        return attrs

    @staticmethod
    def _get_ip(request):
        if not request:
            return None
        xff = request.META.get('HTTP_X_FORWARDED_FOR')
        if xff:
            return xff.split(',')[0].strip()
        return request.META.get('REMOTE_ADDR')

    @staticmethod
    def _get_ua(request):
        if not request:
            return ''
        return request.META.get('HTTP_USER_AGENT', '')

    def create_tokens(self, user, device_id=None):
        """Generate JWT + persist session record."""
        refresh = RefreshToken.for_user(user)

        refresh['email'] = user.email                                      
        refresh['username'] = user.username
        refresh['roles'] = user.get_role_codes()
        if user.employee_id:
            refresh['employee_id'] = str(user.employee.employee_id)

        access = refresh.access_token
        access['email'] = user.email                                       
        access['roles'] = user.get_role_codes()

        request = self.context.get('request')
        UserActiveSession.objects.create(
            user=user,
            device_fingerprint=device_id or self._get_ua(request)[:255],
            refresh_token_jti=refresh['jti'],
            ip_address=self._get_ip(request) or '0.0.0.0',
            user_agent=self._get_ua(request),
            expires_at=timezone.now() + settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME'],
        )

        AuthAuditLog.objects.create(
            user=user,
            username_attempted=user.email,                                 
            event_type='LOGIN_SUCCESS',
            ip_address=self._get_ip(request),
            user_agent=self._get_ua(request),
            details={'device_id': device_id},
        )

        return {
            'access': str(access),
            'refresh': str(refresh),
        }


# ------------------------------------------------------------------------------
# LOGOUT
# ------------------------------------------------------------------------------

class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField(required=True)

    def validate(self, attrs):
        try:
            token = RefreshToken(attrs['refresh'])
            attrs['token_obj'] = token
        except Exception:
            raise serializers.ValidationError({'refresh': 'Invalid or expired token.'})
        return attrs

    def save(self, **kwargs):
        token = self.validated_data['token_obj']
        jti = token.get('jti')

        # Blacklist the token
        try:
            token.blacklist()
        except Exception:
            pass

        # Invalidate active session record
        UserActiveSession.objects.filter(refresh_token_jti=jti).update(is_valid=False)

        # Audit
        request = self.context.get('request')
        user = request.user if request and request.user.is_authenticated else None
        AuthAuditLog.objects.create(
            user=user,
            username_attempted=user.username if user else None,
            event_type='LOGOUT',
            ip_address=self._get_ip(request),
            user_agent=self._get_ua(request),
            details={'jti': jti},
        )
        return {'status': 'SUCCESS', 'message': 'Session token blacklisted.'}

    @staticmethod
    def _get_ip(request):
        if not request:
            return None
        xff = request.META.get('HTTP_X_FORWARDED_FOR')
        if xff:
            return xff.split(',')[0].strip()
        return request.META.get('REMOTE_ADDR')

    @staticmethod
    def _get_ua(request):
        if not request:
            return ''
        return request.META.get('HTTP_USER_AGENT', '')


# ------------------------------------------------------------------------------
# TOKEN REFRESH (extends default to audit)
# ------------------------------------------------------------------------------

class CustomTokenRefreshSerializer(TokenRefreshSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        # Optional: log refresh
        return data


# ------------------------------------------------------------------------------
# CHANGE PASSWORD
# ------------------------------------------------------------------------------

class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True, write_only=True)
    new_password = serializers.CharField(required=True, write_only=True, min_length=8)
    confirm_password = serializers.CharField(required=True, write_only=True)

    def validate(self, attrs):
        user = self.context['request'].user

        if not user.check_password(attrs['old_password']):
            raise serializers.ValidationError({'old_password': 'Old password is incorrect.'})

        if attrs['new_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})

        if attrs['old_password'] == attrs['new_password']:
            raise serializers.ValidationError({'new_password': 'New password must differ from old password.'})

        return attrs

    def save(self, **kwargs):
        user = self.context['request'].user
        user.set_password(self.validated_data['new_password'])
        user.password_changed_at = timezone.now()
        user.save(update_fields=['password', 'password_changed_at'])

        request = self.context.get('request')
        AuthAuditLog.objects.create(
            user=user,
            username_attempted=user.username,
            event_type='PASSWORD_CHANGE',
            ip_address=request.META.get('REMOTE_ADDR'),
            user_agent=request.META.get('HTTP_USER_AGENT', ''),
        )
        return user


# ------------------------------------------------------------------------------
# REGISTER USER (Admin-only — creates Employee + UserAccount together)
# ------------------------------------------------------------------------------

class RegisterUserSerializer(serializers.Serializer):
    # Employee fields
    first_name = serializers.CharField(max_length=50)
    last_name = serializers.CharField(max_length=50)
    official_email = serializers.EmailField()
    phone_number = serializers.CharField(max_length=20)
    date_of_birth = serializers.DateField()
    gender = serializers.ChoiceField(choices=Employee.GENDER_CHOICES, required=False)
    date_of_joining = serializers.DateField()

    # Account fields
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, min_length=8)
    role_ids = serializers.ListField(
        child=serializers.UUIDField(), required=False, allow_empty=True
    )

    def validate_username(self, value):
        if UserAccount.objects.filter(username=value).exists():
            raise serializers.ValidationError('Username already exists.')
        return value

    def validate_official_email(self, value):
        if Employee.objects.filter(official_email=value).exists():
            raise serializers.ValidationError('Email already registered.')
        return value

    def create(self, validated_data):
        role_ids = validated_data.pop('role_ids', [])
        password = validated_data.pop('password')
        username = validated_data.pop('username')

        # Generate employee ID
        last = Employee.objects.order_by('-created_at').first()
        next_num = 1
        if last and last.employee_id.startswith('EMP-'):
            try:
                next_num = int(last.employee_id.split('-')[-1]) + 1
            except (ValueError, IndexError):
                next_num = Employee.objects.count() + 1

        emp_id = f"EMP-{timezone.now().year}-{next_num:04d}"

        employee = Employee.objects.create(
            employee_id=emp_id,
            **validated_data
        )

        user = UserAccount.objects.create_user(
            username=username,
            email=validated_data['official_email'],
            password=password,
            employee=employee,
        )

        # HRMS does not assign roles. NexusOne supplies them at the user's
        # next SSO sign-in; role_ids is accepted only for backward-compatible
        # employee form submissions.

        return user


# ------------------------------------------------------------------------------
# ACTIVE SESSION
# ------------------------------------------------------------------------------

class ActiveSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserActiveSession
        fields = [
            'id', 'device_fingerprint', 'ip_address',
            'user_agent', 'is_valid', 'expires_at', 'created_at',
        ]
        read_only_fields = fields


# ------------------------------------------------------------------------------
# AUDIT LOG
# ------------------------------------------------------------------------------

class AuthAuditLogSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = AuthAuditLog
        fields = [
            'id', 'user', 'username', 'username_attempted',
            'event_type', 'ip_address', 'user_agent',
            'details', 'created_at',
        ]
        read_only_fields = fields

# ==============================================================================
# EMPLOYEE MODULE SERIALIZERS
# ==============================================================================

from .models import Employee, CompanyStructure, JobPosition


class CompanyStructureMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyStructure
        fields = ['id', 'name', 'type','path', 'cost_center_code']


class JobPositionMiniSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)

    class Meta:
        model = JobPosition
        fields = ['id', 'title', 'grade_band', 'department_name']


class EmployeeManagerMiniSerializer(serializers.ModelSerializer):
    """Used to show manager info nested inside employee response."""
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = Employee
        fields = ['id', 'employee_id', 'full_name', 'official_email']


# ------------------------------------------------------------------------------
# LIST SERIALIZER (lightweight — for table view)
# ------------------------------------------------------------------------------

def _employee_status_label(employee):
    label = employee.get_status_display()
    if employee.status in ('ACTIVE', 'PROBATION') and any(
        exit_request.status == 'PENDING_APPROVAL'
        for exit_request in employee.exit_requests.all()
    ):
        return f'{label} (Resignation Requested)'
    return label

class EmployeeListSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    status_label = serializers.SerializerMethodField()
    position_title = serializers.CharField(source='position.title', read_only=True, default=None)
    position_id = serializers.UUIDField(source='position.id', read_only=True, allow_null=True)
    department_name = serializers.SerializerMethodField()
    manager_name = serializers.SerializerMethodField()
    location_name = serializers.SerializerMethodField()
    role_names = serializers.SerializerMethodField()
    role_codes = serializers.SerializerMethodField()
    work_mode_display = serializers.CharField(source='get_work_mode_display', read_only=True)
    class Meta:
        model = Employee
        fields = [
            'id',
            'employee_id',
            'full_name',
            'first_name',
            'last_name',
            'official_email',
            'phone_number',
            'status',
            'status_label',
            'position_title',
            'position_id',
            'department_name','location_name', 
            'manager_name',
            'date_of_joining','role_names','role_codes','work_mode', 'work_mode_display', 'can_self_attend',
        ]
        read_only_fields = fields

    def get_status_label(self, obj):
        return _employee_status_label(obj)

    def get_manager_name(self, obj):
        if obj.reporting_manager:
            return obj.reporting_manager.full_name
        return None
    
    def get_department_name(self, obj):
        #  Try new department field first, fallback to structure_location
        if obj.department:
            return obj.department.name
        if obj.structure_location:
            return obj.structure_location.name
        return None
    
    def get_location_name(self, obj):  
        if obj.location:
            return obj.location.name
        return None
    
    def get_role_names(self, obj):
        # 1. Check if user_account exists and has roles
        if hasattr(obj, 'user_account') and obj.user_account:
            if hasattr(obj.user_account, 'roles'):
                return list(obj.user_account.roles.values_list('role_name', flat=True))
            if hasattr(obj.user_account, 'role') and obj.user_account.role:
                return [obj.user_account.role.role_name]
        
        # 2. Check if roles are attached directly to employee
        if hasattr(obj, 'roles'):
            return list(obj.roles.values_list('role_name', flat=True))
            
        return []

    def get_role_codes(self, obj):
        if hasattr(obj, 'user_account') and obj.user_account:
            if hasattr(obj.user_account, 'roles'):
                return list(obj.user_account.roles.values_list('code', flat=True))
            if hasattr(obj.user_account, 'role') and obj.user_account.role:
                return [obj.user_account.role.code]

        if hasattr(obj, 'roles'):
            return list(obj.roles.values_list('code', flat=True))
            
        return []
# ------------------------------------------------------------------------------
# DETAIL SERIALIZER (full profile view)
# ------------------------------------------------------------------------------

# class EmployeeDetailSerializer(serializers.ModelSerializer):
#     full_name = serializers.CharField(read_only=True)
#     position = JobPositionMiniSerializer(read_only=True)
#     reporting_manager = EmployeeManagerMiniSerializer(read_only=True)
#     structure_location = CompanyStructureMiniSerializer(read_only=True)

#     # NEW: Check if user account exists
#     has_user_account = serializers.SerializerMethodField()
#     user_account_info = serializers.SerializerMethodField()

#     # Masked encrypted fields
#     bank_account = serializers.SerializerMethodField()
#     pan_number = serializers.SerializerMethodField()
#     aadhaar_number = serializers.SerializerMethodField()
#     uan_number = serializers.SerializerMethodField()

#     department_info = CompanyStructureMiniSerializer(source='department', read_only=True)
#     location_info = CompanyStructureMiniSerializer(source='location', read_only=True)
#     cost_center_info = CompanyStructureMiniSerializer(source='cost_center', read_only=True)


#     class Meta:
#         model = Employee
#         fields = [
#             # Identification
#             'id', 'employee_id', 'status',

#             # Personal
#             'first_name', 'last_name', 'full_name',
#             'official_email', 'personal_email', 'phone_number',
#             'date_of_birth', 'gender',

#             # Employment
#             'position', 'reporting_manager', 'structure_location',
#             'date_of_joining', 'date_of_exit',

#             # Bank / Statutory (masked)
#             'bank_account', 'bank_ifsc_code',
#             'pan_number', 'aadhaar_number', 'uan_number',

#             # NEW: User account info
#             'has_user_account', 'user_account_info',

#             # Timestamps
#             'created_at', 'updated_at', 'department_info', 'location_info', 'cost_center_info',
#         ]
#         read_only_fields = fields

#     # ---------- User Account Check ----------
#     def get_has_user_account(self, obj):
#         return hasattr(obj, 'user_account')

#     def get_user_account_info(self, obj):
#         if hasattr(obj, 'user_account'):
#             user = obj.user_account
#             return {
#                 'username': user.username,
#                 'email': user.email,
#                 'is_active': user.is_active,
#                 'is_locked_out': user.is_locked_out,
#                 'last_login': user.last_login,
#                 'roles': list(user.roles.values_list('role_name', flat=True)),
#             }
#         return None

#     # ---------- Masking Logic ----------
#     def _can_see_full_pii(self):
#         request = self.context.get('request')
#         if not request or not request.user.is_authenticated:
#             return False
#         user = request.user
#         return user.has_role('HR_ADMIN') or user.has_role('SYSTEM_ADMIN')

#     def _mask(self, value, visible_chars=4):
#         if not value:
#             return None
#         if self._can_see_full_pii():
#             return value
#         if len(value) <= visible_chars:
#             return '*' * len(value)
#         return '*' * (len(value) - visible_chars) + value[-visible_chars:]

#     def get_bank_account(self, obj):
#         return self._mask(obj.bank_account_encrypted)

#     def get_pan_number(self, obj):
#         return self._mask(obj.pan_number_encrypted)

#     def get_aadhaar_number(self, obj):
#         return self._mask(obj.aadhaar_number_encrypted)

#     def get_uan_number(self, obj):
#         return self._mask(obj.uan_number_encrypted)

class EmployeeDetailSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    status_label = serializers.SerializerMethodField()
    position = JobPositionMiniSerializer(read_only=True)
    reporting_manager = EmployeeManagerMiniSerializer(read_only=True)
    structure_location = CompanyStructureMiniSerializer(read_only=True)

    # 🆕 NEW: Hierarchy detail fields
    department_detail = serializers.SerializerMethodField()
    location_detail = serializers.SerializerMethodField()
    cost_center_detail = serializers.SerializerMethodField()

    # User account check
    has_user_account = serializers.SerializerMethodField()
    user_account_info = serializers.SerializerMethodField()

    # Masked encrypted fields
    bank_account = serializers.SerializerMethodField()
    pan_number = serializers.SerializerMethodField()
    aadhaar_number = serializers.SerializerMethodField()
    uan_number = serializers.SerializerMethodField()

    class Meta:
        model = Employee
        fields = [
            # Identification
            'id', 'employee_id', 'status', 'status_label',

            # Personal
            'first_name', 'last_name', 'full_name',
            'official_email', 'personal_email', 'phone_number',
            'date_of_birth', 'gender',

            # Employment
            'position', 'reporting_manager', 'structure_location',
            'date_of_joining', 'date_of_exit',

            # 🆕 NEW: Hierarchy details
            'department_detail', 'location_detail', 'cost_center_detail',

            # Bank / Statutory (masked)
            'bank_name', 'bank_account_holder_name', 'bank_account', 'bank_ifsc_code',
            'pan_number', 'aadhaar_number', 'uan_number',

            # User account info
            'has_user_account', 'user_account_info',

            # Timestamps
            'created_at', 'updated_at','work_mode', 'can_self_attend',
        ]
        read_only_fields = fields

    def get_status_label(self, obj):
        return _employee_status_label(obj)

    # ---------- 🆕 Hierarchy Methods ----------
    def get_department_detail(self, obj):
        dept = obj.department
        if not dept:
            # Fallback: use structure_location if it's a department
            if obj.structure_location and obj.structure_location.type in ('DEPARTMENT', 'TEAM'):
                dept = obj.structure_location
        if not dept:
            return None
        return {
            'id': str(dept.id),
            'name': dept.name,
            'type': dept.type,
            'path': dept.path or '',
        }

    def get_location_detail(self, obj):
        loc = obj.location
        if not loc:
            return None
        return {
            'id': str(loc.id),
            'name': loc.name,
            'type': loc.type,
            'path': loc.path or '',
        }

    def get_cost_center_detail(self, obj):
        cc = obj.cost_center
        if not cc:
            return None
        return {
            'id': str(cc.id),
            'name': cc.name,
            'type': cc.type,
            'cost_center_code': cc.cost_center_code or '',
        }

    # ---------- User Account Check ----------
    def get_has_user_account(self, obj):
        return hasattr(obj, 'user_account')

    def get_user_account_info(self, obj):
        if hasattr(obj, 'user_account'):
            user = obj.user_account
            return {
                'username': user.username,
                'email': user.email,
                'is_active': user.is_active,
                'is_locked_out': user.is_locked_out,
                'last_login': user.last_login,
                'roles': list(user.roles.values_list('role_name', flat=True)),
            }
        return None

    # ---------- Masking Logic ----------
    def _can_see_full_pii(self):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        user = request.user
        return user.has_role('HR_ADMIN') or user.has_role('SYSTEM_ADMIN')

    def _mask(self, value, visible_chars=4):
        if not value:
            return None
        if self._can_see_full_pii():
            return value
        if len(value) <= visible_chars:
            return '*' * len(value)
        return '*' * (len(value) - visible_chars) + value[-visible_chars:]

    def get_bank_account(self, obj):
        return self._mask(obj.bank_account_encrypted)

    def get_pan_number(self, obj):
        return self._mask(obj.pan_number_encrypted)

    def get_aadhaar_number(self, obj):
        return self._mask(obj.aadhaar_number_encrypted)

    def get_uan_number(self, obj):
        return self._mask(obj.uan_number_encrypted)

# ==============================================================================
# MASTER DATA SERIALIZERS
# ==============================================================================

from .models import CompanyStructure, JobPosition, SystemSetting, ProbationPolicy


# ------------------------------------------------------------------------------
# ROLE (Enhanced)
# ------------------------------------------------------------------------------

class RoleFullSerializer(serializers.ModelSerializer):
    user_count = serializers.SerializerMethodField()

    class Meta:
        model = Role
        fields = [
            'id', 'role_name', 'code', 'description',
            'level', 'is_active', 'user_count',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'user_count', 'created_at', 'updated_at']

    def get_user_count(self, obj):
        return obj.user_accounts.count()

    def validate_code(self, value):
        if not value.replace('_', '').isalnum():
            raise serializers.ValidationError(
                'Code can only contain letters, numbers, and underscores.'
            )
        return value.lower()


# ------------------------------------------------------------------------------
# COMPANY STRUCTURE (Departments / Locations)
# ------------------------------------------------------------------------------

class CompanyStructureSerializer(serializers.ModelSerializer):
    parent_name = serializers.CharField(source='parent.name', read_only=True, default=None)
    children_count = serializers.SerializerMethodField()
    employee_count = serializers.SerializerMethodField()

    class Meta:
        model = CompanyStructure
        fields = [
            'id', 'name', 'type', 'parent', 'parent_name',
            'cost_center_code', 'is_active',
            'children_count', 'employee_count', 'created_at','level', 'path', 'display_name', 'icon', 'color_code',
        ]
        read_only_fields = ['id', 'children_count', 'employee_count', 'created_at', 'level', 'path']

    def get_children_count(self, obj):
        return obj.children.count()

    def get_employee_count(self, obj):
        return obj.employees.filter(is_deleted=False).count()


# ------------------------------------------------------------------------------
# JOB POSITION
# ------------------------------------------------------------------------------

class JobPositionSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)
    department_path = serializers.CharField(source='department.path', read_only=True)
    actual_count = serializers.SerializerMethodField()
    vacancy_count = serializers.SerializerMethodField()
    is_full = serializers.SerializerMethodField()

    class Meta:
        model = JobPosition
        fields = [
            'id', 'title', 'grade_band',
            'department', 'department_name', 'department_path',
            'budgeted_count', 'actual_count', 'vacancy_count', 'is_full',
            'salary_min', 'salary_max',
            'is_active', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'actual_count', 'vacancy_count', 'is_full', 'created_at', 'updated_at']

    def _filled_employee_count(self, obj):
        # The stored actual_count may be stale (bulk imports and legacy updates
        # can bypass the regular position counter updates). Employee assignment
        # rows are the source of truth for displaying headcount.
        annotated_count = getattr(obj, '_filled_employee_count', None)
        if annotated_count is not None:
            return annotated_count
        return obj.employees.filter(is_deleted=False).count()

    def get_actual_count(self, obj):
        return self._filled_employee_count(obj)

    def get_vacancy_count(self, obj):
        return max(0, obj.budgeted_count - self._filled_employee_count(obj))

    def get_is_full(self, obj):
        return self._filled_employee_count(obj) >= obj.budgeted_count

    def validate(self, attrs):
        salary_min = attrs.get('salary_min')
        salary_max = attrs.get('salary_max')
        if salary_min and salary_max and salary_min > salary_max:
            raise serializers.ValidationError({
                'salary_max': 'Maximum salary must be greater than minimum salary.'
            })
        return attrs


class ProbationPolicySerializer(serializers.ModelSerializer):
    department = serializers.PrimaryKeyRelatedField(
        queryset=CompanyStructure.objects.filter(type__in=['DEPARTMENT', 'TEAM'])
    )
    department_name = serializers.CharField(source='department.name', read_only=True)
    position_name = serializers.CharField(source='position.title', read_only=True)

    class Meta:
        model = ProbationPolicy
        fields = [
            'id', 'position', 'position_name', 'department', 'department_name',
            'probation_months', 'reminder_days_before', 'updated_at',
        ]
        read_only_fields = ['id', 'department_name', 'position_name', 'updated_at']

    def validate_probation_months(self, value):
        if value < 1 or value > 60:
            raise serializers.ValidationError('Probation duration must be between 1 and 60 months.')
        return value

    def validate_reminder_days_before(self, value):
        if value < 1 or value > 365:
            raise serializers.ValidationError('Reminder lead time must be between 1 and 365 days.')
        return value


# ------------------------------------------------------------------------------
# EMPLOYEE ID SETTINGS (only)
# ------------------------------------------------------------------------------

class EmployeeIdSettingSerializer(serializers.ModelSerializer):
    updated_by_name = serializers.CharField(source='updated_by.full_name', read_only=True, default=None)

    class Meta:
        model = SystemSetting
        fields = [
            'id', 'key', 'value', 'description',
            'is_editable', 'updated_at', 'updated_by_name',
        ]
        read_only_fields = ['id', 'key', 'is_editable', 'updated_at', 'updated_by_name']


class EmployeeIdPreviewSerializer(serializers.Serializer):
    """For previewing what the next employee ID will look like."""
    prefix = serializers.CharField(required=True, max_length=10)
    include_year = serializers.BooleanField(required=True)
    padding = serializers.IntegerField(required=True, min_value=1, max_value=8)



# ==============================================================================
# EMPLOYEE CREATE / UPDATE SERIALIZER
# ==============================================================================

# ==============================================================================
# EMPLOYEE CREATE / UPDATE SERIALIZER
# ==============================================================================

class EmployeeCreateUpdateSerializer(serializers.ModelSerializer):
    """
    Handles creating and updating employees.
    Optionally creates a UserAccount on create OR on update (if none exists).
    """
    create_user_account = serializers.BooleanField(write_only=True, required=False, default=False)
    password = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
        allow_null=True,
        min_length=8,
    )
    role_ids = serializers.ListField(
        child=serializers.UUIDField(),
        write_only=True, required=False, allow_empty=True
    )
    employee_id = serializers.CharField(required=False, max_length=20, trim_whitespace=True)
    accepted_recruitment_offer = serializers.UUIDField(write_only=True, required=False, allow_null=True)

    class Meta:
        model = Employee
        fields = [
            'employee_id', 'first_name', 'last_name', 'official_email', 'personal_email',
            'phone_number', 'date_of_birth', 'gender',
            'status', 'position', 'reporting_manager', 'structure_location',
            'department', 'location', 'cost_center',
            'date_of_joining', 'date_of_exit','work_mode', 'can_self_attend',
            'bank_name', 'bank_account_holder_name', 'bank_account_encrypted', 'bank_ifsc_code',
            'pan_number_encrypted', 'aadhaar_number_encrypted', 'uan_number_encrypted',
            'create_user_account', 'password', 'role_ids', 'accepted_recruitment_offer',
        ]
        read_only_fields = ['date_of_exit']

    def validate_employee_id(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Employee ID cannot be blank.')
        employees = Employee.objects.filter(employee_id__iexact=value)
        if self.instance:
            employees = employees.exclude(pk=self.instance.pk)
        if employees.exists():
            raise serializers.ValidationError('This employee ID is already in use.')
        return value

    def validate_official_email(self, value):
        qs = Employee.objects.filter(official_email__iexact=value, is_deleted=False)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('An employee with this email already exists.')
        return value

    def validate(self, attrs):
        offer_id = attrs.pop('accepted_recruitment_offer', None)
        if offer_id:
            if self.instance:
                raise serializers.ValidationError({'accepted_recruitment_offer': 'An offer can only be connected when creating the employee profile.'})
            from recruitmentapp.models import CandidateOffer
            offer = CandidateOffer.objects.select_related(
                'application__candidate', 'application__requisition', 'application__requisition__position',
            ).filter(pk=offer_id, status='ACCEPTED').first()
            if offer is None:
                raise serializers.ValidationError({'accepted_recruitment_offer': 'Select a valid accepted recruitment offer.'})
            if offer.application.requisition.position_id != getattr(attrs.get('position'), 'pk', None):
                raise serializers.ValidationError({'accepted_recruitment_offer': 'The selected employee position must match the accepted offer.'})
            candidate_email = offer.application.candidate.email.casefold()
            if candidate_email not in {
                (attrs.get('official_email') or '').strip().casefold(),
                (attrs.get('personal_email') or '').strip().casefold(),
            }:
                raise serializers.ValidationError({'accepted_recruitment_offer': 'Enter the candidate email as the employee personal or official email so the accepted offer can be verified.'})
            attrs['_accepted_recruitment_offer'] = offer

        create_account = attrs.get('create_user_account', False)
        password = attrs.get('password', '').strip() if attrs.get('password') else ''

        if create_account:
            # Check if employee already has an account (only on update)
            if self.instance and hasattr(self.instance, 'user_account'):
                raise serializers.ValidationError({
                    'create_user_account': 'This employee already has a user account.'
                })

            if not password:
                raise serializers.ValidationError({
                    'password': 'Password is required when creating a user account.'
                })
            if len(password) < 8:
                raise serializers.ValidationError({
                    'password': 'Password must be at least 8 characters.'
                })
        return attrs

    def _create_user_account(self, employee, password, role_ids):
        """Helper to create UserAccount for an employee."""
        from .models import UserAccount, Role

        username = employee.official_email.split('@')[0]
        base_username = username
        counter = 1
        while UserAccount.objects.filter(username=username).exists():
            username = f"{base_username}{counter}"
            counter += 1

        user = UserAccount.objects.create_user(
            email=employee.official_email,
            username=username,
            password=password,
            employee=employee,
            is_active=True,
        )

        if role_ids:
            user.roles.set(Role.objects.filter(id__in=role_ids, is_active=True))

        return user

    def create(self, validated_data):
        create_account = validated_data.pop('create_user_account', False)
        password = validated_data.pop('password', None)
        role_ids = validated_data.pop('role_ids', None)

        # The Add Employee workflow always begins in probation; bulk imports
        # use their own importer and retain the status supplied in the file.
        validated_data['status'] = 'PROBATION'

        employee = Employee.objects.create(**validated_data)
        from payrollapp.services.employee_profile_sync_service import sync_employee_profile
        actor = getattr(self.context.get('request').user, 'employee', None) if self.context.get('request') else None
        sync_employee_profile(employee, created_by=actor)

        if create_account and password:
            self._create_user_account(employee, password, role_ids)

        return employee

    def update(self, instance, validated_data):
        # Extract user account fields
        create_account = validated_data.pop('create_user_account', False)
        password = validated_data.pop('password', None)
        role_ids = validated_data.pop('role_ids', [])

        # Update employee fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        from payrollapp.services.employee_profile_sync_service import sync_employee_profile
        actor = getattr(self.context.get('request').user, 'employee', None) if self.context.get('request') else None
        sync_employee_profile(instance, created_by=actor, include_statutory=False)

        # ----------------------------------------------------------------------
        # 🚀 FIX: Sync linked UserAccount email if official_email was updated
        # ----------------------------------------------------------------------
        if hasattr(instance, 'user_account') and instance.user_account:
            user_account = instance.user_account
            if user_account.email != instance.official_email:
                user_account.email = instance.official_email
                user_account.save(update_fields=['email'])
            if role_ids is not None:
                # HRMS owns all authorization. SSO only supplies identity and
                # HRMS application access, so every active local role is
                # editable here, including SYSTEM_ADMIN.
                user_account.roles.set(Role.objects.filter(id__in=role_ids, is_active=True))

        # Create user account if requested (and doesn't exist)
        if create_account and password and not hasattr(instance, 'user_account'):
            self._create_user_account(instance, password, role_ids or [])

        return instance


# ==============================================================================
# EMPLOYEE DOCUMENTS
# ==============================================================================

from .models import EmployeeDocument


class EmployeeDocumentSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    uploaded_by_name = serializers.CharField(source='uploaded_by.full_name', read_only=True, default=None)
    is_expired = serializers.BooleanField(read_only=True)
    days_until_expiry = serializers.IntegerField(read_only=True)
    document_type_display = serializers.CharField(source='get_document_type_display', read_only=True)

    class Meta:
        model = EmployeeDocument
        fields = [
            'id', 'employee',
            'document_type', 'document_type_display',
            'document_name',
            'file_path', 'file_url',
            'file_size_kb', 'mime_type',
            'expiry_date', 'is_expired', 'days_until_expiry',
            'alert_fired_count',
            'uploaded_by', 'uploaded_by_name',
            'uploaded_at',
        ]
        read_only_fields = [
            'id', 'file_url', 'file_size_kb', 'mime_type',
            'is_expired', 'days_until_expiry',
            'alert_fired_count', 'uploaded_by', 'uploaded_by_name',
            'uploaded_at',
        ]

    def get_file_url(self, obj):
        if obj.file_path:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.file_path.url)
            return obj.file_path.url
        return None

    def create(self, validated_data):
        # Auto-compute file size + mime type
        file_obj = validated_data.get('file_path')
        if file_obj:
            validated_data['file_size_kb'] = round(file_obj.size / 1024)
            validated_data['mime_type'] = getattr(file_obj, 'content_type', '')
        return super().create(validated_data)


# ==============================================================================
# EMPLOYEE AUDIT LOG
# ==============================================================================

from .models import EmployeeAuditLog


# ==============================================================================
# EMPLOYEE AUDIT LOG (with UUID → name resolution)
# ==============================================================================

from .models import EmployeeAuditLog


class EmployeeAuditLogSerializer(serializers.ModelSerializer):
    modified_by_name = serializers.CharField(
        source='modified_by.full_name', read_only=True, default='System'
    )
    modified_by_id = serializers.CharField(
        source='modified_by.employee_id', read_only=True, default=None
    )
    field_display = serializers.SerializerMethodField()
    old_value_display = serializers.SerializerMethodField()
    new_value_display = serializers.SerializerMethodField()

    class Meta:
        model = EmployeeAuditLog
        fields = [
            'id', 'employee',
            'field_name', 'field_display',
            'old_value', 'new_value',
            'old_value_display', 'new_value_display',
            'modified_by', 'modified_by_name', 'modified_by_id',
            'changed_at',
        ]
        read_only_fields = fields

    def get_field_display(self, obj):
        """Human-friendly field labels."""
        labels = {
            'first_name': 'First Name',
            'last_name': 'Last Name',
            'official_email': 'Official Email',
            'personal_email': 'Personal Email',
            'phone_number': 'Phone Number',
            'gender': 'Gender',
            'status': 'Status',
            'position_id': 'Position',
            'reporting_manager_id': 'Reporting Manager',
            'structure_location_id': 'Department/Location (Legacy)',
            'department_id': 'Department',
            'location_id': 'Location',
            'cost_center_id': 'Cost Center',
            'date_of_joining': 'Date of Joining',
            'date_of_exit': 'Date of Exit',
            'bank_ifsc_code': 'Bank IFSC Code',
            'work_mode': 'Work Mode',               
        'can_self_attend': 'Self-Attendance',   
        }
        return labels.get(obj.field_name, obj.field_name.replace('_', ' ').title())

    def _resolve_uuid(self, field_name, value):
        """Convert UUID references to human-readable names."""
        if not value or value in ('None', 'null', ''):
            return None

        from .models import JobPosition, Employee, CompanyStructure

        try:
            if field_name == 'position_id':
                pos = JobPosition.objects.filter(id=value).first()
                return f"{pos.title} ({pos.grade_band})" if pos else 'Unknown Position'

            if field_name == 'reporting_manager_id':
                mgr = Employee.objects.filter(id=value).first()
                return f"{mgr.full_name} ({mgr.employee_id})" if mgr else 'Unknown Manager'

            if field_name in ('structure_location_id', 'department_id', 'location_id', 'cost_center_id'):
                struct = CompanyStructure.objects.filter(id=value).first()
                if struct:
                    return f"{struct.name} ({struct.get_type_display()})"
                return 'Unknown'
        except Exception:
            return value

        return value

    def get_old_value_display(self, obj):
        return self._resolve_uuid(obj.field_name, obj.old_value)

    def get_new_value_display(self, obj):
        return self._resolve_uuid(obj.field_name, obj.new_value)



# ==============================================================================
# APPROVAL WORKFLOW SERIALIZERS
# ==============================================================================

from .models import (
    ApprovalWorkflow, ApprovalWorkflowStep, LetterTemplate,
    LifecycleChangeRequest, LifecycleApprovalAction, Notification
)


class ApprovalWorkflowStepSerializer(serializers.ModelSerializer):
    approver_type_display = serializers.CharField(source='get_approver_type_display', read_only=True)
    specific_employee_name = serializers.CharField(source='specific_employee.full_name', read_only=True, default=None)

    class Meta:
        model = ApprovalWorkflowStep
        fields = [
            'id', 'step_number', 'step_name',
            'approver_type', 'approver_type_display',
            'specific_employee', 'specific_employee_name',
            'sla_hours',
        ]


class ApprovalWorkflowSerializer(serializers.ModelSerializer):
    steps = ApprovalWorkflowStepSerializer(many=True, required=False)
    module_display = serializers.CharField(source='get_module_display', read_only=True)
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True, default=None)

    class Meta:
        model = ApprovalWorkflow
        fields = [
            'id', 'name', 'module', 'module_display', 'description',
            'is_active', 'steps',
            'created_by', 'created_by_name', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_by', 'created_at', 'updated_at']

    def create(self, validated_data):
        steps_data = validated_data.pop('steps', [])
        workflow = ApprovalWorkflow.objects.create(**validated_data)
        for step_data in steps_data:
            ApprovalWorkflowStep.objects.create(workflow=workflow, **step_data)
        return workflow

    def update(self, instance, validated_data):
        steps_data = validated_data.pop('steps', None)
        
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        
        if steps_data is not None:
            # Replace all steps
            instance.steps.all().delete()
            for step_data in steps_data:
                ApprovalWorkflowStep.objects.create(workflow=instance, **step_data)
        return instance


class ApproverOptionSerializer(serializers.Serializer):
    """For dropdown: 'HR_ADMIN - Sarah Kumar (EMP-2026-001)'"""
    id = serializers.CharField()
    label = serializers.CharField()
    role = serializers.CharField()
    employee_id = serializers.CharField(required=False, allow_null=True)


# ------------------------------------------------------------------------------
# LETTER TEMPLATE
# ------------------------------------------------------------------------------

class LetterTemplateSerializer(serializers.ModelSerializer):
    template_type_display = serializers.CharField(source='get_template_type_display', read_only=True)
    creation_method_display = serializers.CharField(source='get_creation_method_display', read_only=True)
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True, default=None)

    class Meta:
        model = LetterTemplate
        fields = [
            'id', 'name', 'template_type', 'template_type_display',
            'subject', 'body_html',
            'creation_method', 'creation_method_display', 'ai_prompt',
            'is_default', 'is_active',
            'created_by', 'created_by_name', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_by', 'created_at', 'updated_at']


class AIGenerateTemplateSerializer(serializers.Serializer):
    prompt = serializers.CharField(min_length=10)
    template_type = serializers.ChoiceField(choices=LetterTemplate.TEMPLATE_TYPE_CHOICES)


# ------------------------------------------------------------------------------
# LIFECYCLE REQUEST
# ------------------------------------------------------------------------------

class LifecycleApprovalActionSerializer(serializers.ModelSerializer):
    assigned_to_name = serializers.CharField(source='assigned_to.full_name', read_only=True)
    assigned_to_employee_id = serializers.CharField(source='assigned_to.employee_id', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = LifecycleApprovalAction
        fields = [
            'id', 'step_number', 'step_name',
            'assigned_to', 'assigned_to_name', 'assigned_to_employee_id',
            'status', 'status_display',
            'acted_at', 'comments', 'due_at', 'created_at',
        ]
        read_only_fields = fields


class LifecycleChangeRequestListSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source='employee.full_name', read_only=True)
    employee_id_display = serializers.CharField(source='employee.employee_id', read_only=True)
    requested_by_name = serializers.CharField(source='requested_by.full_name', read_only=True)
    change_type_display = serializers.CharField(source='get_change_type_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = LifecycleChangeRequest
        fields = [
            'id', 'request_number', 'employee', 'employee_name', 'employee_id_display',
            'change_type', 'change_type_display',
            'status', 'status_display', 'current_step_number',
            'effective_date', 'requested_by', 'requested_by_name',
            'created_at', 'completed_at',
        ]


class LifecycleChangeRequestDetailSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source='employee.full_name', read_only=True)
    employee_id_display = serializers.CharField(source='employee.employee_id', read_only=True)
    requested_by_name = serializers.CharField(source='requested_by.full_name', read_only=True)
    change_type_display = serializers.CharField(source='get_change_type_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    current_position_title = serializers.CharField(source='current_position.title', read_only=True, default=None)
    proposed_position_title = serializers.CharField(source='proposed_position.title', read_only=True, default=None)
    current_manager_name = serializers.CharField(source='current_manager.full_name', read_only=True, default=None)
    proposed_manager_name = serializers.CharField(source='proposed_manager.full_name', read_only=True, default=None)
    current_location_name = serializers.CharField(source='current_location.name', read_only=True, default=None)
    proposed_location_name = serializers.CharField(source='proposed_location.name', read_only=True, default=None)

    workflow_name = serializers.CharField(source='workflow.name', read_only=True)
    workflow_total_steps = serializers.SerializerMethodField()
    approval_actions = LifecycleApprovalActionSerializer(many=True, read_only=True)
    letter_url = serializers.SerializerMethodField()
    current_department_name = serializers.SerializerMethodField()
    current_location_display = serializers.SerializerMethodField()
    proposed_department_name = serializers.SerializerMethodField()
    proposed_location_display = serializers.SerializerMethodField()
    class Meta:
        model = LifecycleChangeRequest
        fields = [
            'id', 'request_number',
            'employee', 'employee_name', 'employee_id_display',
            'change_type', 'change_type_display',
            'current_position', 'current_position_title',
            'proposed_position', 'proposed_position_title',
            'current_manager', 'current_manager_name',
            'proposed_manager', 'proposed_manager_name',
            'current_location', 'current_location_name',
            'proposed_location', 'proposed_location_name',
            'current_status', 'proposed_status',
            'effective_date', 'reason',
            'status', 'status_display', 'current_step_number',
            'workflow', 'workflow_name',
            'requested_by', 'requested_by_name',
            'rejection_reason', 'completed_at',
            'letter_template', 'generated_document', 'letter_url',
            'approval_actions','workflow_total_steps',
            'created_at', 'updated_at','current_department_name', 'current_location_display',
            'proposed_department_name', 'proposed_location_display',
        ]
        read_only_fields = fields
    def get_workflow_total_steps(self, obj):
        return obj.workflow.steps.count()
    
    def get_letter_url(self, obj):
        if obj.generated_document and obj.generated_document.file_path:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.generated_document.file_path.url)
        return None
    
    def get_current_department_name(self, obj):
        """Get department from employee's actual department field."""
        emp = obj.employee
        if emp.department:
            return emp.department.name
        if emp.structure_location and emp.structure_location.type in ('DEPARTMENT', 'TEAM'):
            return emp.structure_location.name
        return None

    def get_current_location_display(self, obj):
        """Get actual physical location."""
        emp = obj.employee
        if emp.location:
            return emp.location.name
        return None

    def get_proposed_department_name(self, obj):
        """If proposed_location is a department, show it here."""
        loc = obj.proposed_location
        if loc and loc.type in ('DEPARTMENT', 'TEAM'):
            return loc.name
        return None

    def get_proposed_location_display(self, obj):
        """If proposed_location is a location, show it here."""
        loc = obj.proposed_location
        if loc and loc.type in ('LOCATION', 'HQ'):
            return loc.name
        return None

class LifecycleChangeRequestCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = LifecycleChangeRequest
        fields = [
            'employee', 'change_type',
            'proposed_position', 'proposed_manager', 'proposed_location', 'proposed_status',
            'effective_date', 'reason',
        ]

    def validate(self, attrs):
        # Ensure at least one proposed change is provided
        has_change = any([
            attrs.get('proposed_position'),
            attrs.get('proposed_manager'),
            attrs.get('proposed_location'),
            attrs.get('proposed_status'),
        ])
        if not has_change:
            raise serializers.ValidationError(
                'At least one proposed change (position, manager, location, or status) is required.'
            )
        return attrs


class ApprovalActionSerializer(serializers.Serializer):
    """For approve/reject actions."""
    comments = serializers.CharField(required=False, allow_blank=True)
    letter_template_id = serializers.UUIDField(required=False, allow_null=True,
                                                help_text="Required at final approval step")


class RejectActionSerializer(serializers.Serializer):
    reason = serializers.CharField(min_length=5)


# ------------------------------------------------------------------------------
# NOTIFICATIONS
# ------------------------------------------------------------------------------

class NotificationSerializer(serializers.ModelSerializer):
    notification_type_display = serializers.CharField(source='get_notification_type_display', read_only=True)

    class Meta:
        model = Notification
        fields = [
            'id', 'notification_type', 'notification_type_display',
            'title', 'message', 'link', 'metadata',
            'is_read', 'read_at', 'created_at',
        ]
        read_only_fields = fields


# KRA and KPI module===================================== 

# ==============================================================================
# PERFORMANCE MANAGEMENT —  SERIALIZERS
# ==============================================================================

from .models import (
    RatingScale, OrganizationalPriority,
    DepartmentalKRA, DepartmentalKPI,
    KRALibrary, KPILibraryItem
)


# ------------------------------------------------------------------------------
# RATING SCALE
# ------------------------------------------------------------------------------

class RatingScaleSerializer(serializers.ModelSerializer):
    class Meta:
        model = RatingScale
        fields = [
            'id', 'rating', 'label', 'description',
            'min_percent', 'max_percent', 'color_code',
            'triggers_pip', 'is_active',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def validate(self, attrs):
        min_p = attrs.get('min_percent')
        max_p = attrs.get('max_percent')
        if min_p is not None and max_p is not None and min_p > max_p:
            raise serializers.ValidationError({
                'max_percent': 'Max percent must be greater than or equal to min percent'
            })
        return attrs


# ------------------------------------------------------------------------------
# ORGANIZATIONAL PRIORITY
# ------------------------------------------------------------------------------

class OrganizationalPrioritySerializer(serializers.ModelSerializer):
    owner_name = serializers.CharField(source='owner.full_name', read_only=True, default=None)
    owner_employee_id = serializers.CharField(source='owner.employee_id', read_only=True, default=None)
    review_frequency_display = serializers.CharField(source='get_review_frequency_display', read_only=True)
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True, default=None)

    class Meta:
        model = OrganizationalPriority
        fields = [
            'id', 'financial_year', 'priority_number',
            'title', 'description', 'target',
            'owner', 'owner_name', 'owner_employee_id',
            'review_frequency', 'review_frequency_display',
            'is_active',
            'created_by', 'created_by_name',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_by', 'created_at', 'updated_at']


# ------------------------------------------------------------------------------
# DEPARTMENTAL KRA / KPI
# ------------------------------------------------------------------------------

class DepartmentalKPISerializer(serializers.ModelSerializer):
    kpi_type_display = serializers.CharField(source='get_kpi_type_display', read_only=True)

    class Meta:
        model = DepartmentalKPI
        fields = [
            'id', 'dept_kra', 'name', 'kpi_type', 'kpi_type_display',
            'formula', 'target', 'data_source', 'weight',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class DepartmentalKRASerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)
    linked_priority_title = serializers.CharField(
        source='linked_priority.title', read_only=True, default=None
    )
    owner_name = serializers.CharField(source='owner.full_name', read_only=True, default=None)
    kpis = DepartmentalKPISerializer(many=True, read_only=True)

    class Meta:
        model = DepartmentalKRA
        fields = [
            'id', 'department', 'department_name',
            'financial_year',
            'linked_priority', 'linked_priority_title',
            'name', 'description', 'weight_in_dept',
            'owner', 'owner_name',
            'is_active', 'kpis',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


# ------------------------------------------------------------------------------
# KRA LIBRARY / KPI LIBRARY
# ------------------------------------------------------------------------------

class KPILibraryItemSerializer(serializers.ModelSerializer):
    indicator_type_display = serializers.CharField(source='get_indicator_type_display', read_only=True)
    kpi_type_display = serializers.CharField(source='get_kpi_type_display', read_only=True)
    measurement_frequency_display = serializers.CharField(
        source='get_measurement_frequency_display', read_only=True
    )
    kra_name = serializers.CharField(source='kra.name', read_only=True)

    class Meta:
        model = KPILibraryItem
        fields = [
            'id', 'kra', 'kra_name',
            'name', 'description',
            'indicator_type', 'indicator_type_display',
            'kpi_type', 'kpi_type_display',
            'default_formula', 'default_data_source',
            'measurement_frequency', 'measurement_frequency_display',
            'suggested_baseline',
            'suggested_target_minimum',
            'suggested_target_expected',
            'suggested_target_exceptional',
            'is_active', 'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class KRALibrarySerializer(serializers.ModelSerializer):
    kra_source_display = serializers.CharField(source='get_kra_source_display', read_only=True)
    applicable_position_titles = serializers.SerializerMethodField()
    applicable_department_names = serializers.SerializerMethodField()
    kpi_options = KPILibraryItemSerializer(many=True, read_only=True)
    kpi_count = serializers.SerializerMethodField()
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True, default=None)

    class Meta:
        model = KRALibrary
        fields = [
            'id', 'name', 'description',
            'kra_source', 'kra_source_display',
            'applicable_positions', 'applicable_position_titles',
            'applicable_departments', 'applicable_department_names',
            'peer_rating_required', 'is_mandatory',
            'suggested_weight_min', 'suggested_weight_max',
            'is_active', 'kpi_options', 'kpi_count',
            'created_by', 'created_by_name',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_by', 'created_at', 'updated_at']

    def get_applicable_position_titles(self, obj):
        return [{'id': str(p.id), 'title': p.title} for p in obj.applicable_positions.all()]

    def get_applicable_department_names(self, obj):
        return [{'id': str(d.id), 'name': d.name} for d in obj.applicable_departments.all()]

    def get_kpi_count(self, obj):
        return obj.kpi_options.filter(is_active=True).count()


class KRALibraryMiniSerializer(serializers.ModelSerializer):
    """Lightweight serializer for dropdowns."""
    class Meta:
        model = KRALibrary
        fields = ['id', 'name', 'kra_source', 'peer_rating_required']

# ==============================================================================
# PERFORMANCE MANAGEMENT — NEW SERIALIZERS for KRA KPI restructuring
# ==============================================================================
from .models import (
    AnnualPerformancePlan, QuarterlyReview, MonthlyPerformancePlan,
    MonthlyKRA, MonthlyKPI, MonthlyKPIEvidence,CarryForwardRecord
)

class MonthlyKPIEvidenceSerializer(serializers.ModelSerializer):
    uploaded_by_name = serializers.CharField(source='uploaded_by.full_name', read_only=True, default=None)
    class Meta:
        model = MonthlyKPIEvidence
        fields = '__all__'

class MonthlyKPISerializer(serializers.ModelSerializer):
    evidences = MonthlyKPIEvidenceSerializer(many=True, read_only=True)
    class Meta:
        model = MonthlyKPI
        fields = '__all__'



class AnnualPerformancePlanListSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source='employee.full_name', read_only=True)
    employee_id_display = serializers.CharField(source='employee.employee_id', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    
    class Meta:
        model = AnnualPerformancePlan
        fields = [
            'id', 'employee', 'employee_name', 'employee_id_display',
            'financial_year', 'plan_start_date', 'plan_end_date',
            'status', 'status_display', 'annual_score', 'annual_rating'
        ]

class CarryForwardRecordSerializer(serializers.ModelSerializer):
    source_kpi_name = serializers.CharField(source='source_kpi.name', read_only=True)
    source_kra_name = serializers.CharField(source='source_kpi.monthly_kra.name', read_only=True, default='')
    requested_by_name = serializers.CharField(source='requested_by.full_name', read_only=True, default=None)
    approved_by_name = serializers.CharField(source='approved_by.full_name', read_only=True, default=None)

    class Meta:
        model = CarryForwardRecord
        fields = '__all__'

from .models import MonthlyPeerNomination, MonthlyPeerRating

# class MonthlyPeerRatingSerializer(serializers.ModelSerializer):
#     peer_name = serializers.CharField(
#         source='nomination.nominated_peer.full_name', read_only=True, default=None
#     )
#     peer_employee_id = serializers.CharField(
#         source='nomination.nominated_peer.employee_id', read_only=True, default=None
#     )
#     status_display = serializers.CharField(source='get_status_display', read_only=True)

#     class Meta:
#         model = MonthlyPeerRating
#         fields = [
#             'id', 'nomination', 'peer_name', 'peer_employee_id',
#             'status', 'status_display', 'rating',
#             'strengths_comment', 'improvements_comment', 'additional_comments',
#             'decline_reason', 'submitted_at', 'created_at',
#         ]
#         read_only_fields = ['id', 'submitted_at', 'created_at']

class MonthlyPeerRatingSerializer(serializers.ModelSerializer):
    peer_name = serializers.CharField(
        source='nomination.nominated_peer.full_name', read_only=True, default=None
    )
    peer_employee_id = serializers.CharField(
        source='nomination.nominated_peer.employee_id', read_only=True, default=None
    )
    target_employee_name = serializers.CharField(
        source='nomination.monthly_kra.monthly_plan.annual_plan.employee.full_name',
        read_only=True, default=None
    )
    target_employee_id = serializers.CharField(
        source='nomination.monthly_kra.monthly_plan.annual_plan.employee.employee_id',
        read_only=True, default=None
    )
    kra_name = serializers.CharField(
        source='nomination.monthly_kra.name', read_only=True, default=None
    )
    kra_description = serializers.CharField(
        source='nomination.monthly_kra.description', read_only=True, default=None
    )
    financial_year = serializers.CharField(
        source='nomination.monthly_kra.monthly_plan.annual_plan.financial_year',
        read_only=True, default=None
    )
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = MonthlyPeerRating
        fields = [
            'id', 'nomination', 'peer_name', 'peer_employee_id',
            'target_employee_name', 'target_employee_id',
            'kra_name', 'kra_description', 'financial_year',
            'status', 'status_display', 'rating',
            'strengths_comment', 'improvements_comment', 'additional_comments',
            'decline_reason', 'submitted_at', 'created_at',
        ]
        read_only_fields = ['id', 'submitted_at', 'created_at']
class MonthlyPeerNominationSerializer(serializers.ModelSerializer):
    peer_name = serializers.CharField(source='nominated_peer.full_name', read_only=True)
    peer_employee_id = serializers.CharField(source='nominated_peer.employee_id', read_only=True)
    rating = MonthlyPeerRatingSerializer(read_only=True)
    nominated_by_name = serializers.CharField(
        source='nominated_by.full_name', read_only=True, default=None
    )

    class Meta:
        model = MonthlyPeerNomination
        fields = [
            'id', 'monthly_kra', 'nominated_peer', 'peer_name', 'peer_employee_id',
            'nominated_by', 'nominated_by_name', 'rating', 'created_at',
        ]
        read_only_fields = ['id', 'nominated_by', 'created_at']

class MonthlyKRASerializer(serializers.ModelSerializer):
    kpis = MonthlyKPISerializer(many=True, read_only=True)
    peer_nominations = MonthlyPeerNominationSerializer(many=True, read_only=True)
    kra_type_display = serializers.CharField(source='get_kra_type_display', read_only=True)
    class Meta:
        model = MonthlyKRA
        fields = '__all__'

class MonthlyPerformancePlanSerializer(serializers.ModelSerializer):
    kras = MonthlyKRASerializer(many=True, read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    class Meta:
        model = MonthlyPerformancePlan
        fields = '__all__'        


class QuarterlyReviewSerializer(serializers.ModelSerializer):
    monthly_plans = MonthlyPerformancePlanSerializer(many=True, read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    class Meta:
        model = QuarterlyReview
        fields = '__all__'

class AnnualPerformancePlanDetailSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source='employee.full_name', read_only=True)
    employee_id_display = serializers.CharField(source='employee.employee_id', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    quarterly_reviews = QuarterlyReviewSerializer(many=True, read_only=True)
    
    class Meta:
        model = AnnualPerformancePlan
        fields = '__all__'


# ==============================================================================
# COMMON + DEPARTMENTAL KRA MASTER SERIALIZERS
# ==============================================================================
from .models import (
    CommonKRAMaster, CommonKPIMaster,
    DepartmentalKRAMaster, DepartmentalKPIMaster,
)

class CommonKPIMasterSerializer(serializers.ModelSerializer):
    class Meta:
        model = CommonKPIMaster
        fields = [
            'id', 'common_kra', 'name', 'description',
            'metric_type', 'default_target', 'weight_in_kra',
        ]
        read_only_fields = ['id']


class CommonKRAMasterSerializer(serializers.ModelSerializer):
    kpis = CommonKPIMasterSerializer(many=True, required=False)

    class Meta:
        model = CommonKRAMaster
        fields = [
            'id', 'financial_year', 'name', 'description',
            'default_weight', 'applies_to_all', 'is_active',
            'kpis', 'created_at',
        ]
        read_only_fields = ['id', 'created_at']

    def create(self, validated_data):
        kpis_data = validated_data.pop('kpis', [])
        kra = CommonKRAMaster.objects.create(**validated_data)
        for kpi in kpis_data:
            CommonKPIMaster.objects.create(common_kra=kra, **kpi)
        return kra

    def update(self, instance, validated_data):
        kpis_data = validated_data.pop('kpis', None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        # Optional full replace of nested KPIs if provided
        if kpis_data is not None:
            instance.kpis.all().delete()
            for kpi in kpis_data:
                CommonKPIMaster.objects.create(common_kra=instance, **kpi)

        return instance


class DepartmentalKPIMasterSerializer(serializers.ModelSerializer):
    class Meta:
        model = DepartmentalKPIMaster
        fields = [
            'id', 'dept_kra', 'name',
            'metric_type', 'default_target', 'weight_in_kra',
        ]
        read_only_fields = ['id']


class DepartmentalKRAMasterSerializer(serializers.ModelSerializer):
    kpis = DepartmentalKPIMasterSerializer(many=True, required=False)
    department_name = serializers.CharField(source='department.name', read_only=True)

    class Meta:
        model = DepartmentalKRAMaster
        fields = [
            'id', 'financial_year', 'department', 'department_name',
            'name', 'description', 'default_weight', 'is_active',
            'kpis', 'created_at',
        ]
        read_only_fields = ['id', 'created_at', 'department_name']

    def create(self, validated_data):
        kpis_data = validated_data.pop('kpis', [])
        kra = DepartmentalKRAMaster.objects.create(**validated_data)
        for kpi in kpis_data:
            DepartmentalKPIMaster.objects.create(dept_kra=kra, **kpi)
        return kra

    def update(self, instance, validated_data):
        kpis_data = validated_data.pop('kpis', None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if kpis_data is not None:
            instance.kpis.all().delete()
            for kpi in kpis_data:
                DepartmentalKPIMaster.objects.create(dept_kra=instance, **kpi)

        return instance

# from .models import (
#     PerformanceCycle, EmployeeScorecard,
#     EmployeeKRA, EmployeeKPI, EmployeeKPIEvidence,KRAPeerNomination, PeerRating
# )


# ------------------------------------------------------------------------------
# PERFORMANCE CYCLE
# ------------------------------------------------------------------------------

# class PerformanceCycleSerializer(serializers.ModelSerializer):
#     cycle_type_display = serializers.CharField(source='get_cycle_type_display', read_only=True)
#     status_display = serializers.CharField(source='get_status_display', read_only=True)
#     current_phase = serializers.CharField(read_only=True)
#     applicable_department_names = serializers.SerializerMethodField()
#     scorecard_count = serializers.SerializerMethodField()
#     created_by_name = serializers.CharField(source='created_by.full_name', read_only=True, default=None)

#     class Meta:
#         model = PerformanceCycle
#         fields = [
#             'id', 'name', 'cycle_type', 'cycle_type_display',
#             'financial_year', 'period_start', 'period_end',
#             'goal_setting_start', 'goal_setting_end',
#             'manager_review_start', 'manager_review_end',
#             'working_start', 'working_end',
#             'peer_rating_start', 'peer_rating_end',
#             'self_review_start', 'self_review_end',
#             'final_review_start', 'final_review_end',
#             'finalization_start', 'finalization_end',
#             'status', 'status_display', 'current_phase',
#             'applicable_departments', 'applicable_department_names',
#             'description', 'scorecard_count',
#             'created_by', 'created_by_name',
#             'created_at', 'updated_at',
#         ]
#         read_only_fields = ['id', 'created_by', 'created_at', 'updated_at']

#     def get_applicable_department_names(self, obj):
#         return [{'id': str(d.id), 'name': d.name} for d in obj.applicable_departments.all()]

#     def get_scorecard_count(self, obj):
#         return obj.scorecards.count()

#     def validate(self, attrs):
#         # Ensure dates are in logical order
#         checks = [
#             ('goal_setting_start', 'goal_setting_end'),
#             ('manager_review_start', 'manager_review_end'),
#             ('working_start', 'working_end'),
#             ('peer_rating_start', 'peer_rating_end'),
#             ('self_review_start', 'self_review_end'),
#             ('final_review_start', 'final_review_end'),
#             ('finalization_start', 'finalization_end'),
#         ]
#         for start, end in checks:
#             s = attrs.get(start, self.instance and getattr(self.instance, start))
#             e = attrs.get(end, self.instance and getattr(self.instance, end))
#             if s and e and s > e:
#                 raise serializers.ValidationError({
#                     end: f'{end} must be after {start}'
#                 })
#         return attrs


# # ------------------------------------------------------------------------------
# # EMPLOYEE KPI + EVIDENCE
# # ------------------------------------------------------------------------------

# class EmployeeKPIEvidenceSerializer(serializers.ModelSerializer):
#     file_url = serializers.SerializerMethodField()
#     uploaded_by_name = serializers.CharField(source='uploaded_by.full_name', read_only=True, default=None)

#     class Meta:
#         model = EmployeeKPIEvidence
#         fields = [
#             'id', 'kpi', 'file', 'file_url', 'file_name',
#             'file_size_kb', 'mime_type', 'description',
#             'uploaded_by', 'uploaded_by_name', 'uploaded_at',
#         ]
#         read_only_fields = ['id', 'file_url', 'file_size_kb', 'mime_type', 'uploaded_by', 'uploaded_at']

#     def get_file_url(self, obj):
#         if obj.file:
#             request = self.context.get('request')
#             if request:
#                 return request.build_absolute_uri(obj.file.url)
#             return obj.file.url
#         return None

#     def create(self, validated_data):
#         file_obj = validated_data.get('file')
#         if file_obj:
#             validated_data['file_size_kb'] = round(file_obj.size / 1024)
#             validated_data['mime_type'] = getattr(file_obj, 'content_type', '')
#             if not validated_data.get('file_name'):
#                 validated_data['file_name'] = file_obj.name
#         return super().create(validated_data)


# class EmployeeKPISerializer(serializers.ModelSerializer):
#     kpi_type_display = serializers.CharField(source='get_kpi_type_display', read_only=True)
#     indicator_type_display = serializers.CharField(source='get_indicator_type_display', read_only=True)
#     evidences = EmployeeKPIEvidenceSerializer(many=True, read_only=True)

#     class Meta:
#         model = EmployeeKPI
#         fields = [
#             'id', 'employee_kra', 'library_kpi',
#             'name', 'description',
#             'indicator_type', 'indicator_type_display',
#             'kpi_type', 'kpi_type_display',
#             'formula', 'baseline',
#             'target_minimum', 'target_expected', 'target_exceptional',
#             'data_source', 'weight_in_kra', 'action_plan',
#             'self_actual', 'self_rating', 'self_comment', 'self_reviewed_at',
#             'manager_actual', 'manager_rating', 'manager_comment',
#             'manager_override_reason', 'manager_reviewed_at',
#             'weighted_score', 'display_order',
#             'evidences',
#             'created_at', 'updated_at',
#         ]
#         read_only_fields = [
#             'id', 'weighted_score',
#             'self_reviewed_at', 'manager_reviewed_at',
#             'created_at', 'updated_at',
#         ]


# # ------------------------------------------------------------------------------
# # EMPLOYEE KRA
# # ------------------------------------------------------------------------------

# class EmployeeKRASerializer(serializers.ModelSerializer):
#     kra_source_display = serializers.CharField(source='get_kra_source_display', read_only=True)
#     kpis = EmployeeKPISerializer(many=True, read_only=True)
#     linked_priority_title = serializers.CharField(
#         source='linked_priority.title', read_only=True, default=None
#     )

#     class Meta:
#         model = EmployeeKRA
#         fields = [
#             'id', 'scorecard', 'library_kra',
#             'name', 'description', 'weight',
#             'peer_rating_required',
#             'kra_source', 'kra_source_display',
#             'linked_priority', 'linked_priority_title',
#             'rationale', 'kra_score', 'display_order',
#             'kpis',
#             'created_at', 'updated_at',
#         ]
#         read_only_fields = ['id', 'kra_score', 'created_at', 'updated_at']


# # ------------------------------------------------------------------------------
# # EMPLOYEE SCORECARD
# # ------------------------------------------------------------------------------

# class EmployeeScorecardListSerializer(serializers.ModelSerializer):
#     employee_name = serializers.CharField(source='employee.full_name', read_only=True)
#     employee_id_display = serializers.CharField(source='employee.employee_id', read_only=True)
#     cycle_name = serializers.CharField(source='cycle.name', read_only=True)
#     cycle_type = serializers.CharField(source='cycle.cycle_type', read_only=True)
#     status_display = serializers.CharField(source='get_status_display', read_only=True)
#     kra_count = serializers.SerializerMethodField()

#     class Meta:
#         model = EmployeeScorecard
#         fields = [
#             'id', 'employee', 'employee_name', 'employee_id_display',
#             'cycle', 'cycle_name', 'cycle_type',
#             'status', 'status_display',
#             'total_weight', 'kra_count',
#             'final_score', 'final_rating',
#             'created_at',
#         ]
#         read_only_fields = fields

#     def get_kra_count(self, obj):
#         return obj.kras.count()


# class EmployeeScorecardDetailSerializer(serializers.ModelSerializer):
#     employee_name = serializers.CharField(source='employee.full_name', read_only=True)
#     employee_id_display = serializers.CharField(source='employee.employee_id', read_only=True)
#     employee_position = serializers.CharField(source='employee.position.title', read_only=True, default=None)
#     employee_department = serializers.CharField(
#         source='employee.structure_location.name', read_only=True, default=None
#     )
#     reporting_manager_name = serializers.CharField(
#         source='employee.reporting_manager.full_name', read_only=True, default=None
#     )
#     cycle = PerformanceCycleSerializer(read_only=True)
#     status_display = serializers.CharField(source='get_status_display', read_only=True)
#     kras = EmployeeKRASerializer(many=True, read_only=True)
#     manager_signed_off_by_name = serializers.CharField(
#         source='manager_signed_off_by.full_name', read_only=True, default=None
#     )

#     class Meta:
#         model = EmployeeScorecard
#         fields = [
#             'id',
#             'employee', 'employee_name', 'employee_id_display',
#             'employee_position', 'employee_department', 'reporting_manager_name',
#             'cycle',
#             'status', 'status_display',
#             'total_weight',
#             'self_score', 'peer_score', 'manager_score',
#             'final_score', 'final_rating',
#             'employee_signed_off_at', 'manager_signed_off_at',
#             'manager_signed_off_by', 'manager_signed_off_by_name',
#             'sent_back_reason', 'sent_back_at',
#             'kras',
#             'created_at', 'updated_at',
#         ]
#         read_only_fields = [
#             'id', 'employee', 'cycle', 'total_weight',
#             'self_score', 'peer_score', 'manager_score',
#             'final_score', 'final_rating',
#             'employee_signed_off_at', 'manager_signed_off_at',
#             'manager_signed_off_by',
#             'sent_back_at',
#             'created_at', 'updated_at',
#         ]


# # Add KRA from library payload
# class AddLibraryKRASerializer(serializers.Serializer):
#     library_kra_id = serializers.UUIDField()
#     weight = serializers.DecimalField(max_digits=5, decimal_places=2, required=False)
#     include_all_kpis = serializers.BooleanField(default=True)


# # Send back for revision
# class SendBackSerializer(serializers.Serializer):
#     reason = serializers.CharField(min_length=5)


# # ------------------------------------------------------------------------------
# # EMPLOYEE MINI (for peer selection dropdowns)
# # ------------------------------------------------------------------------------

# class EmployeeForPeerSerializer(serializers.ModelSerializer):
#     """Lightweight employee data for peer selection dropdown."""
#     full_name = serializers.CharField(read_only=True)
#     position_title = serializers.CharField(source='position.title', read_only=True, default=None)
#     department_name = serializers.CharField(
#         source='structure_location.name', read_only=True, default=None
#     )

#     class Meta:
#         model = Employee
#         fields = [
#             'id', 'employee_id', 'full_name',
#             'position_title', 'department_name',
#         ]


# # ------------------------------------------------------------------------------
# # PEER RATING
# # ------------------------------------------------------------------------------

# class PeerRatingSerializer(serializers.ModelSerializer):
#     """
#     Full peer rating (includes comments — for HR/Manager view).
#     """
#     peer_name = serializers.CharField(source='nomination.nominated_peer.full_name', read_only=True)
#     peer_employee_id = serializers.CharField(source='nomination.nominated_peer.employee_id', read_only=True)
#     status_display = serializers.CharField(source='get_status_display', read_only=True)

#     class Meta:
#         model = PeerRating
#         fields = [
#             'id', 'nomination',
#             'peer_name', 'peer_employee_id',
#             'rating',
#             'strengths_comment',
#             'improvements_comment',
#             'additional_comments',
#             'is_anonymous_to_employee',
#             'status', 'status_display',
#             'decline_reason',
#             'submitted_at', 'due_at',
#             'created_at',
#         ]
#         read_only_fields = [
#             'id', 'nomination', 'peer_name', 'peer_employee_id',
#             'submitted_at', 'created_at',
#         ]


# class PeerRatingForEmployeeSerializer(serializers.ModelSerializer):
#     """
#     Sanitized peer rating for the RATED EMPLOYEE.
#     Hides peer identity and comments (only shows aggregated score).
#     """
#     class Meta:
#         model = PeerRating
#         fields = [
#             'id',
#             'rating',
#             'status',
#             'submitted_at',
#         ]
#         # NO peer_name, NO comments, NO nomination link


# class PeerRatingSubmitSerializer(serializers.Serializer):
#     """Payload when peer submits their rating."""
#     rating = serializers.IntegerField(min_value=1, max_value=5)
#     strengths_comment = serializers.CharField(required=False, allow_blank=True)
#     improvements_comment = serializers.CharField(required=False, allow_blank=True)
#     additional_comments = serializers.CharField(required=False, allow_blank=True)


# class PeerRatingDeclineSerializer(serializers.Serializer):
#     """Payload when peer declines to rate."""
#     decline_reason = serializers.CharField(min_length=5)


# # ------------------------------------------------------------------------------
# # PEER NOMINATION
# # ------------------------------------------------------------------------------

# class KRAPeerNominationSerializer(serializers.ModelSerializer):
#     peer = EmployeeForPeerSerializer(source='nominated_peer', read_only=True)
#     nominated_by_name = serializers.CharField(
#         source='nominated_by.full_name', read_only=True, default=None
#     )
#     rating = PeerRatingSerializer(read_only=True)

#     class Meta:
#         model = KRAPeerNomination
#         fields = [
#             'id', 'employee_kra',
#             'nominated_peer', 'peer',
#             'nominated_by', 'nominated_by_name',
#             'nominated_at',
#             'rating',
#         ]
#         read_only_fields = ['id', 'nominated_at']


# # ------------------------------------------------------------------------------
# # NOMINATE PEERS PAYLOAD
# # ------------------------------------------------------------------------------

# class NominatePeersSerializer(serializers.Serializer):
#     """
#     Payload when manager nominates peers for a KRA.
#     { "employee_kra_id": "...", "peer_ids": ["uuid1", "uuid2", ...] }
#     """
#     employee_kra_id = serializers.UUIDField()
#     peer_ids = serializers.ListField(
#         child=serializers.UUIDField(),
#         min_length=2,
#         max_length=5,
#     )


# # ------------------------------------------------------------------------------
# # PENDING PEER REVIEWS (for /my-peer-reviews page)
# # ------------------------------------------------------------------------------

# class PendingPeerReviewSerializer(serializers.ModelSerializer):
#     """
#     What a peer sees in their "pending peer reviews" list.
#     Shows WHO to review + WHICH KRA + when it's due.
#     """
#     employee_name = serializers.CharField(
#         source='nomination.employee_kra.scorecard.employee.full_name',
#         read_only=True,
#     )
#     employee_id_display = serializers.CharField(
#         source='nomination.employee_kra.scorecard.employee.employee_id',
#         read_only=True,
#     )
#     employee_position = serializers.CharField(
#         source='nomination.employee_kra.scorecard.employee.position.title',
#         read_only=True,
#         default=None,
#     )
#     kra_name = serializers.CharField(
#         source='nomination.employee_kra.name',
#         read_only=True,
#     )
#     kra_description = serializers.CharField(
#         source='nomination.employee_kra.description',
#         read_only=True,
#     )
#     cycle_name = serializers.CharField(
#         source='nomination.employee_kra.scorecard.cycle.name',
#         read_only=True,
#     )
#     status_display = serializers.CharField(source='get_status_display', read_only=True)

#     class Meta:
#         model = PeerRating
#         fields = [
#             'id',
#             'employee_name', 'employee_id_display', 'employee_position',
#             'kra_name', 'kra_description',
#             'cycle_name',
#             'status', 'status_display',
#             'due_at', 'submitted_at',
#             'rating',
#         ]
#         read_only_fields = fields


# ==============================================================================
# FORGOT PASSWORD SERIALIZERS
# ==============================================================================

class ForgotPasswordRequestSerializer(serializers.Serializer):
    """Step 1: User provides email → OTP sent."""
    email = serializers.EmailField(required=True)


class ForgotPasswordVerifyOTPSerializer(serializers.Serializer):
    """Step 2: User provides email + OTP → returns reset_token."""
    email = serializers.EmailField(required=True)
    otp = serializers.CharField(min_length=6, max_length=6, required=True)


class ForgotPasswordResetSerializer(serializers.Serializer):
    """Step 3: User provides reset_token + new password."""
    reset_token = serializers.CharField(required=True)
    new_password = serializers.CharField(
        required=True, write_only=True, min_length=8
    )
    confirm_password = serializers.CharField(
        required=True, write_only=True
    )

    def validate(self, attrs):
        if attrs['new_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({
                'confirm_password': 'Passwords do not match.'
            })
        return attrs




class CompanyLogoSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = CompanyLogo
        fields = ['id', 'name', 'logo', 'logo_url', 'tagline', 
                  'company_url', 'is_active', 'uploaded_at']
        read_only_fields = ['id', 'uploaded_at']

    def get_logo_url(self, obj):
        if obj.logo:
            # HRMS is mounted below /hrms by the NexusOne reverse proxy.
            # Returning the internal Docker host (for example, backend) makes
            # the logo unreachable from users' browsers.
            return f'/hrms{obj.logo.url}'
        return None
