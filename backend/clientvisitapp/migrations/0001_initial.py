import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True
    dependencies = [("HRMSapp", "0042_merge_employee_exit_and_sso_branches")]
    operations = [
        migrations.CreateModel(
            name="ClientVisit",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("project_management_project_id", models.PositiveBigIntegerField(db_index=True)),
                ("customer_company", models.CharField(max_length=255)),
                ("customer_location", models.CharField(max_length=500)),
                ("meeting_with", models.CharField(max_length=255)),
                ("meeting_date", models.DateField(db_index=True)),
                ("start_time", models.TimeField()),
                ("end_time", models.TimeField()),
                ("agenda", models.TextField(blank=True)),
                ("notes", models.TextField(blank=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("attendees", models.ManyToManyField(blank=True, related_name="attended_client_visits", to="HRMSapp.employee")),
                ("owner", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="owned_client_visits", to="HRMSapp.employee")),
            ],
            options={"ordering": ["meeting_date", "start_time"]},
        ),
    ]
