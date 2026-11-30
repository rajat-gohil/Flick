"""
Scheduled/cron management command for TMDB catalog slice ingestion.
Usage:
    python manage.py ingest_tmdb_catalog [--seed 42] [--pages-per-slice 2] [--process-queue]
"""

from __future__ import annotations

from django.core.management import call_command
from django.core.management.base import BaseCommand

from core.constants.catalog_ingestion import INGESTION_PAGES_PER_SLICE
from core.services.tmdb_ingestion import run_ingestion_batch


class Command(BaseCommand):
    help = "Ingest diverse TMDB catalog slices into the local Movie queue."

    def add_arguments(self, parser):
        parser.add_argument("--seed", type=int, default=None, help="Optional RNG seed for reproducible page sampling.")
        parser.add_argument(
            "--pages-per-slice",
            type=int,
            default=INGESTION_PAGES_PER_SLICE,
            help="Number of TMDB discover pages to sample per slice.",
        )
        parser.add_argument(
            "--process-queue",
            action="store_true",
            help="Also drain pending CatalogueJob tasks once via run_intelligence_worker --once.",
        )

    def handle(self, *args, **options):
        seed = options.get("seed")
        pages_per_slice = max(1, int(options.get("pages_per_slice") or INGESTION_PAGES_PER_SLICE))
        stats = run_ingestion_batch(seed=seed, pages_per_slice=pages_per_slice)
        self.stdout.write(
            self.style.SUCCESS(
                f"Catalog ingestion complete: slices={stats['slices']} fetched={stats['fetched']} "
                f"deduped={stats['deduped']} new_ingested={stats['new_ingested']}"
            )
        )
        if options.get("process_queue"):
            from core.models import CatalogueJob
            target_types = ["catalogue_classification", "catalogue_enrichment", "catalog_slice_ingestion"]
            for _ in range(50):
                if not CatalogueJob.objects.filter(job_type__in=target_types, status="pending").exists():
                    break
                call_command("run_intelligence_worker", "--once", "--batch-size", "50")
