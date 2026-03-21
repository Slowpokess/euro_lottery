"""
Games App Configuration
"""
from django.apps import AppConfig


class GamesConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'games'
    verbose_name = 'Game Engine'

    def ready(self):
        """
        Import game modules when app is ready.
        This triggers game registration.
        """
        import games.signals  # noqa
