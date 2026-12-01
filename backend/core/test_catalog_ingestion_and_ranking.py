from datetime import date
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings

from core.constants.catalog_ingestion import TASTE_BLEND_WEIGHTS
from core.models import (
    CatalogueJob,
    Genre,
    InteractionLog,
    Movie,
    MovieKeyword,
    Swipe,
    Session,
    UserTasteProfile,
)
from core.services.enrichment_handlers import handle_catalogue_classification
from core.services.solo_quick_pick import SoloQuickPickFilters, SoloQuickPickService
from core.services.tmdb_ingestion import (
    DiscoverySlice,
    ingest_slice,
    trigger_background_ingestion,
)

User = get_user_model()


class CatalogIngestionAndRankingTests(TestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(username="solo_tester", password="pw")
        self.g_comedy = Genre.objects.create(tmdb_id=35, name="Comedy")
        self.g_scifi = Genre.objects.create(tmdb_id=878, name="Science Fiction")
        self.g_drama = Genre.objects.create(tmdb_id=18, name="Drama")
        self.g_action = Genre.objects.create(tmdb_id=28, name="Action")

        self.kw_time_loop = MovieKeyword.objects.create(tmdb_id=9001, name="time loop")

        # Create 12 movies with varying recency, popularity, language, and taste match
        self.movies = []
        for idx in range(10):
            m = Movie.objects.create(
                tmdb_id=5000 + idx,
                title=f"Catalog Movie {idx}",
                rating=7.5,
                vote_count=500 + idx * 100,
                release_date=date(2015, 1, 1),
                original_language="en",
                display_ready=True,
                recommendable=True,
                provenance="tmdb_catalogue",
                credits_summary={"runtime": 105},
                tmdb_genre_ids=[35],
            )
            m.genres.add(self.g_comedy)
            self.movies.append(m)

        # Recent + popular English hit
        self.recent_popular = Movie.objects.create(
            tmdb_id=6001,
            title="Recent Hit 2025",
            rating=8.4,
            vote_count=8000,
            release_date=date(2025, 6, 1),
            original_language="en",
            display_ready=True,
            recommendable=True,
            provenance="tmdb_catalogue",
            credits_summary={"runtime": 115},
            tmdb_genre_ids=[28],
        )
        self.recent_popular.genres.add(self.g_action)

        # Recent Telugu hit (for onboarding language preference test)
        self.recent_telugu = Movie.objects.create(
            tmdb_id=6002,
            title="Telugu Hit 2025",
            rating=8.3,
            vote_count=4000,
            release_date=date(2025, 4, 1),
            original_language="te",
            display_ready=True,
            recommendable=True,
            provenance="tmdb_catalogue",
            credits_summary={"runtime": 140},
            tmdb_genre_ids=[28],
        )
        self.recent_telugu.genres.add(self.g_action)

        # Underrated niche Sci-Fi gem matching user's taste profile
        self.niche_taste_gem = Movie.objects.create(
            tmdb_id=6003,
            title="Niche Time Loop Gem",
            rating=8.1,
            vote_count=450,
            release_date=date(2014, 3, 15),
            original_language="en",
            display_ready=True,
            recommendable=True,
            provenance="tmdb_catalogue",
            credits_summary={"runtime": 98},
            tmdb_genre_ids=[878],
        )
        self.niche_taste_gem.genres.add(self.g_scifi)
        self.niche_taste_gem.keywords.add(self.kw_time_loop)

    @override_settings(CATALOG_INGESTION_ENABLED=True)
    def test_cold_start_favors_recent_popular_and_respects_onboarding_language(self):
        UserTasteProfile.objects.create(
            user=self.user,
            preferred_languages=["te"],
            learned_weights={},
        )
        res = SoloQuickPickService.get_deck(
            self.user,
            SoloQuickPickFilters(limit=10),
        )
        ids = [m.id for m in res["movies"]]
        # Both recent Telugu (onboarding boost) and recent popular hit outrank older 2015 baseline
        self.assertIn(self.recent_telugu.id, ids[:3])
        self.assertIn(self.recent_popular.id, ids[:3])
        self.assertEqual(res["confidence"], "COLD_START")

    @override_settings(CATALOG_INGESTION_ENABLED=True)
    def test_developed_user_high_confidence_ranks_by_taste_and_keeps_exploration(self):
        # 10+ interactions -> HIGH confidence
        for i in range(10):
            InteractionLog.objects.create(
                user=self.user,
                movie=self.movies[i],
                event_type="swipe_like",
                weight=1.0,
            )
        UserTasteProfile.objects.create(
            user=self.user,
            learned_weights={
                "genres": {"Science Fiction": 8.0, "Action": -2.0},
                "keywords": {"time loop": 7.0},
            },
        )
        res = SoloQuickPickService.get_deck(
            self.user,
            SoloQuickPickFilters(limit=10),
        )
        self.assertEqual(res["confidence"], "HIGH")
        ids = [m.id for m in res["movies"]]
        self.assertIn(self.niche_taste_gem.id, ids[:3])
        # Already swiped movies (if in Swipe) are excluded; let's verify seen-set exclusion
        sess = Session.objects.create(code="SEEN1", host=self.user)
        Swipe.objects.create(session=sess, user=self.user, movie=self.niche_taste_gem, reaction=Swipe.LIKE)
        res2 = SoloQuickPickService.get_deck(
            self.user,
            SoloQuickPickFilters(limit=10),
        )
        self.assertNotIn(self.niche_taste_gem.id, [m.id for m in res2["movies"]])

    @override_settings(CATALOG_INGESTION_ENABLED=True)
    def test_blended_low_and_medium_confidence_shift_smoothly(self):
        # 1 interaction -> LOW (0.20 taste weight)
        InteractionLog.objects.create(
            user=self.user,
            movie=self.movies[0],
            event_type="swipe_like",
            weight=1.0,
        )
        profile = UserTasteProfile.objects.create(
            user=self.user,
            learned_weights={"genres": {"Science Fiction": 4.0}, "keywords": {"time loop": 4.0}},
        )
        low_res = SoloQuickPickService.get_deck(self.user, SoloQuickPickFilters(limit=10))
        self.assertEqual(low_res["confidence"], "LOW")
        self.assertEqual(TASTE_BLEND_WEIGHTS["LOW"], 0.20)

        # Add 3 more interactions -> MEDIUM (0.50 taste weight)
        for i in range(1, 4):
            InteractionLog.objects.create(
                user=self.user,
                movie=self.movies[i],
                event_type="swipe_like",
                weight=1.0,
            )
        profile.save()
        med_res = SoloQuickPickService.get_deck(self.user, SoloQuickPickFilters(limit=10))
        self.assertEqual(med_res["confidence"], "MEDIUM")
        self.assertEqual(TASTE_BLEND_WEIGHTS["MEDIUM"], 0.50)
        # In MEDIUM, niche_taste_gem climbs higher than in LOW or remains top-ranked
        low_pos = [m.id for m in low_res["movies"]].index(self.niche_taste_gem.id)
        med_pos = [m.id for m in med_res["movies"]].index(self.niche_taste_gem.id)
        self.assertLessEqual(med_pos, low_pos)

    @override_settings(CATALOG_INGESTION_ENABLED=False)
    def test_feature_flag_off_preserves_old_behavior_and_no_background_jobs(self):
        before_jobs = CatalogueJob.objects.filter(job_type="catalog_slice_ingestion").count()
        res = SoloQuickPickService.get_deck(
            self.user,
            SoloQuickPickFilters(limit=10, mode="surprise"),
        )
        self.assertEqual(len(res["movies"]), 10)
        after_jobs = CatalogueJob.objects.filter(job_type="catalog_slice_ingestion").count()
        self.assertEqual(before_jobs, after_jobs)

    @override_settings(CATALOG_INGESTION_ENABLED=True, TMDB_API_KEY="fake-key")
    def test_ingestion_dedupe_empty_duplicate_and_tmdb_down(self):
        sl = DiscoverySlice(name="test_slice", max_page=5, pages_to_fetch=1)

        # 1. Duplicate + already-local tmdb_id are deduped before _ingest_tmdb_results
        payload = {
            "results": [
                {"id": 6001, "title": "Already Local", "poster_path": "/a.jpg", "release_date": "2025-01-01", "original_language": "en", "genre_ids": [28]},
                {"id": 99001, "title": "Brand New Film", "poster_path": "/b.jpg", "release_date": "2024-05-01", "original_language": "te", "genre_ids": [28]},
                {"id": 99001, "title": "Brand New Film Dup", "poster_path": "/b.jpg", "release_date": "2024-05-01", "original_language": "te", "genre_ids": [28]},
            ]
        }
        with patch("core.services.tmdb_ingestion.discover_movies", return_value=(payload, "tmdb")):
            stats = ingest_slice(sl, seed=1)
        self.assertEqual(stats["deduped"], 2)
        self.assertEqual(stats["new_ingested"], 1)
        new_movie = Movie.objects.get(tmdb_id=99001)
        # Newly ingested movie starts as needs_review / recommendable=False until worker enriches it
        self.assertEqual(new_movie.provenance, "needs_review")
        self.assertFalse(new_movie.recommendable)

        # 2. Empty results
        with patch("core.services.tmdb_ingestion.discover_movies", return_value=({"results": []}, "tmdb")):
            empty_stats = ingest_slice(sl, seed=2)
        self.assertEqual(empty_stats["new_ingested"], 0)

        # 3. TMDB down -> logs & returns 0 without crashing
        with patch("core.services.tmdb_ingestion.discover_movies", side_effect=RuntimeError("TMDB unreachable")):
            with patch("core.services.tmdb_ingestion.time.sleep"):
                down_stats = ingest_slice(sl, seed=3)
        self.assertEqual(down_stats["new_ingested"], 0)

    def test_enrichment_failure_leaves_movie_unrecommendable_not_half_enriched(self):
        sl = DiscoverySlice(name="fail_slice", max_page=1, pages_to_fetch=1)
        payload = {
            "results": [
                {"id": 99002, "title": "Pending Film", "poster_path": "/p.jpg", "release_date": "2024-01-01", "original_language": "en", "genre_ids": [35]}
            ]
        }
        with override_settings(TMDB_API_KEY="fake-key"):
            with patch("core.services.tmdb_ingestion.discover_movies", return_value=(payload, "tmdb")):
                ingest_slice(sl, seed=1)

        movie = Movie.objects.get(tmdb_id=99002)
        job = CatalogueJob.objects.get(job_type="catalogue_classification", entity_id=str(movie.id))

        # Simulate TMDB failure during classification/enrichment
        with patch("core.services.enrichment_handlers.acquire_tmdb_token", return_value=True):
            with patch("core.services.enrichment_handlers._tmdb_api_get", return_value=MagicMock(status_code=500, raise_for_status=MagicMock(side_effect=RuntimeError("500")))):
                with self.assertRaises(RuntimeError):
                    handle_catalogue_classification(job, "w1", job.lease_token or __import__("uuid").uuid4(), 1)

        movie.refresh_from_db()
        self.assertEqual(movie.provenance, "needs_review")
        self.assertFalse(movie.recommendable)

    @override_settings(CATALOG_INGESTION_ENABLED=True)
    def test_background_trigger_cooldown_prevents_stampede(self):
        first = trigger_background_ingestion(reason="surprise", language="te", cooldown_seconds=600)
        second = trigger_background_ingestion(reason="surprise", language="te", cooldown_seconds=600)
        self.assertTrue(first)
        self.assertFalse(second)
        self.assertEqual(CatalogueJob.objects.filter(job_type="catalog_slice_ingestion").count(), 1)

    @override_settings(CATALOG_INGESTION_ENABLED=True)
    def test_retrieval_triggers_regional_background_slice_ingestion(self):
        from core.services.retrieval import CandidateRetrievalService
        pool = CandidateRetrievalService.retrieve_candidates(
            constraints={"languages": ["te"]},
            auto_replenish=True,
        )
        self.assertGreaterEqual(pool.total_count, 0)
        self.assertTrue(
            CatalogueJob.objects.filter(job_type="catalog_slice_ingestion").exists()
        )
