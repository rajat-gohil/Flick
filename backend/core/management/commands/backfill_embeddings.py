"""
Management command to precompute Gemini semantic embeddings (`gemini-embedding-001`)
for display_ready/recommendable catalogue movies and Solo/Room mood prompts.

Safe on Gemini API free tier (100 RPM, 30k TPM, 1,000 RPD): skips unchanged rows
via `embedding_source_hash`, chunks batches to stay well below TPM limits, and throttles
between batches.
"""

from django.core.management.base import BaseCommand, CommandError

from core.models import Movie
from core.services.embeddings import (
    EmbeddingAPIError,
    EmbeddingConfigurationError,
    SemanticEmbeddingService,
)


class Command(BaseCommand):
    help = "Backfill 256-dim Gemini semantic embeddings for movies and curated mood prompts."

    def add_arguments(self, parser):
        parser.add_argument(
            "--limit",
            type=int,
            default=None,
            help="Maximum number of candidate movies to inspect/embed.",
        )
        parser.add_argument(
            "--batch-size",
            type=int,
            default=25,
            help="Movies per Gemini batchEmbedContents call (default: 25, max: 50).",
        )
        parser.add_argument(
            "--sleep",
            type=float,
            default=0.75,
            help="Seconds to pause between batches to respect free-tier RPM/TPM limits (default: 0.75).",
        )
        parser.add_argument(
            "--force",
            action="store_true",
            help="Recompute embeddings even when source hashes match.",
        )
        parser.add_argument(
            "--moods-only",
            action="store_true",
            help="Only embed mood prompt vectors and skip movies.",
        )
        parser.add_argument(
            "--skip-moods",
            action="store_true",
            help="Skip mood prompt vector generation.",
        )
        parser.add_argument(
            "--include-all-movies",
            action="store_true",
            help="Include non-display_ready movies in addition to display_ready titles.",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Show counts of stale/missing vectors without calling Gemini API.",
        )

    def handle(self, *args, **options):
        force = options["force"]
        batch_size = options["batch_size"]
        sleep_seconds = max(0.0, float(options["sleep"]))
        dry_run = options["dry_run"]
        limit = options["limit"]

        try:
            if not options["skip_moods"]:
                mood_res = SemanticEmbeddingService.embed_mood_prompts(
                    force=force,
                    batch_size=batch_size,
                    dry_run=dry_run,
                )
                self.stdout.write(
                    f"Mood prompts: total={mood_res['total']}, pending={mood_res['to_embed']}, "
                    f"embedded={mood_res['embedded']}, unchanged={mood_res['skipped_unchanged']}"
                )

            if not options["moods_only"]:
                qs = Movie.objects.all()
                if not options["include_all_movies"]:
                    qs = qs.filter(display_ready=True)
                qs = qs.prefetch_related("genres", "keywords", "tags").order_by("id")
                if limit and limit > 0:
                    qs = qs[:limit]

                movie_res = SemanticEmbeddingService.embed_movies(
                    qs,
                    force=force,
                    batch_size=batch_size,
                    sleep_seconds=sleep_seconds,
                    dry_run=dry_run,
                )
                self.stdout.write(
                    f"Movies: scanned={movie_res['scanned']}, pending={movie_res['to_embed']}, "
                    f"embedded={movie_res['embedded']}, unchanged={movie_res['skipped_unchanged']}, "
                    f"empty={movie_res['skipped_empty']}"
                )
        except EmbeddingConfigurationError as exc:
            raise CommandError(str(exc)) from exc
        except EmbeddingAPIError as exc:
            raise CommandError(f"Gemini API error during backfill: {exc}") from exc
