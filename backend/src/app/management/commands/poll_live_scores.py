from django.core.management.base import BaseCommand

from services.live.poller_service import PollerService


class Command(BaseCommand):
    help = "Poll live NBA scores into Redis until no game is live or about to tip off"

    def handle(self, *args, **options):
        PollerService().run()
