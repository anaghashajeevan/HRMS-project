from django.db import migrations, models
import django.db.models.deletion


ACTION_CHOICES = [
    ("customer_visits", "Customer visits"),
    ("decision_maker_meetings", "Decision maker meetings"),
    ("new_decision_maker_contact", "New decision maker contact"),
    ("telecalling", "Telecalling"),
    ("product_presentations", "Product presentations"),
    ("qualified_leads", "Qualified leads"),
    ("demos_scheduled", "Demos scheduled"),
    ("quotations", "Quotations"),
    ("follow_ups", "Follow ups"),
]


class Migration(migrations.Migration):
    dependencies = [("clientvisitapp", "0009_merge_20261203_1205")]

    operations = [
        migrations.CreateModel(
            name="SalesActivity",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("business", models.TextField(blank=True)),
                ("requirement", models.TextField(blank=True)),
                ("next_action", models.CharField(max_length=100)),
                ("action_category", models.CharField(blank=True, choices=ACTION_CHOICES, max_length=40)),
                ("due_date", models.CharField(blank=True, max_length=80)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("employee", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="sales_activities", to="HRMSapp.employee")),
                ("visit", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="sales_activities", to="clientvisitapp.clientvisit")),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="SalesActivityTarget",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("action_category", models.CharField(choices=ACTION_CHOICES, max_length=40)),
                ("target", models.PositiveIntegerField(default=0)),
                ("employee", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="sales_activity_targets", to="HRMSapp.employee")),
            ],
        ),
        migrations.AddConstraint(
            model_name="salesactivitytarget",
            constraint=models.UniqueConstraint(fields=("employee", "action_category"), name="unique_sales_activity_target"),
        ),
    ]
