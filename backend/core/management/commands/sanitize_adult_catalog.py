"""
Management command to demote existing explicit adult / pornographic movies
in the local or production catalog so they are excluded from recommendations,
search, and browse views.
"""

from django.core.management.base import BaseCommand

from core.models import Movie
from core.services.content_safety import is_explicit_adult_content


class Command(BaseCommand):
    help = "Demote explicit adult / pornographic movies (display_ready=False, recommendable=False)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Report matching movies without modifying the database.",
        )

    def handle(self, *args, **options):
        dry_run = bool(options.get("dry_run"))
        qs = (
            Movie.objects.filter(display_ready=True)
            .prefetch_related("keywords")
            .only("id", "tmdb_id", "title", "overview", "display_ready", "recommendable")
            .order_by("id")
        )

        checked = 0
        demoted = 0
        for movie in qs:
            checked += 1
            kw_names = [kw.name for kw in movie.keywords.all()]
            if is_explicit_adult_content(
                title=movie.title,
                overview=movie.overview,
                keywords=kw_names,
            ):
                demoted += 1
                self.stdout.write(
                    f"[{'DRY-RUN' if dry_run else 'DEMOTED'}] id={movie.id} tmdb_id={movie.tmdb_id} title={movie.title!r}"
                )
                if not dry_run:
                    Movie.objects._trusted_update_eligibility(
                        movie_pk=movie.pk,
                        display_ready=False,
                        recommendable=False,
                    )

        self.stdout.write(
            self.style.SUCCESS(
                f"sanitize_adult_catalog complete: checked={checked}, flagged={demoted}, dry_run={dry_run}"
            )
        )
