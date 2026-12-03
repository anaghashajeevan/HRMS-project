from django.db import migrations, models
import django.utils.timezone


class Migration(migrations.Migration):
    dependencies = [("clientvisitapp", "0010_sales_activity")]

    operations = [
        migrations.AddField(
            model_name="salesactivitytarget",
            name="target_date",
            field=models.DateField(default=django.utils.timezone.localdate),
        ),
        migrations.RemoveConstraint(
            model_name="salesactivitytarget",
            name="unique_sales_activity_target",
        ),
        migrations.AddConstraint(
            model_name="salesactivitytarget",
            constraint=models.UniqueConstraint(
                fields=("employee", "action_category", "target_date"),
                name="unique_sales_activity_daily_target",
            ),
        ),
    ]
