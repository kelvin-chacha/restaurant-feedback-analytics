from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('feedback', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='feedback',
            name='recorded_by_name',
            field=models.TextField(blank=True, default=''),
        ),
    ]
