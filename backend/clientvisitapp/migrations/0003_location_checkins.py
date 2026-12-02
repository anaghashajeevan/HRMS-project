import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("clientvisitapp", "0002_clientvisit_customer_address_and_approval")]

    operations = [
        migrations.AddField(model_name="clientvisit", name="customer_latitude", field=models.FloatField(blank=True, null=True)),
        migrations.AddField(model_name="clientvisit", name="customer_longitude", field=models.FloatField(blank=True, null=True)),
        migrations.CreateModel(
            name="ClientVisitCheckIn",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("latitude", models.FloatField()),
                ("longitude", models.FloatField()),
                ("accuracy_meters", models.FloatField()),
                ("distance_meters", models.FloatField()),
                ("is_within_geofence", models.BooleanField(default=False)),
                ("checked_in_at", models.DateTimeField(auto_now=True)),
                ("employee", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="client_visit_check_ins", to="HRMSapp.employee")),
                ("visit", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="check_ins", to="clientvisitapp.clientvisit")),
            ],
            options={"ordering": ["checked_in_at"]},
        ),
        migrations.AddConstraint(model_name="clientvisitcheckin", constraint=models.UniqueConstraint(fields=("visit", "employee"), name="unique_client_visit_employee_checkin")),
    ]
