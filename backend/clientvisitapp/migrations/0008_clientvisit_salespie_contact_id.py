from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("clientvisitapp", "0007_clientvisit_salespie_account_id_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="clientvisit",
            name="salespie_contact_id",
            field=models.PositiveBigIntegerField(blank=True, null=True),
        ),
    ]
