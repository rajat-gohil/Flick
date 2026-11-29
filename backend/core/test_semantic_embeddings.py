"""
Unit and integration tests for Phase 2 Precomputed Gemini Semantic Embeddings.

Covers:
1. Pure-Python vector math & manual L2 normalization of truncated MRL vectors.
2. Gemini batchEmbedContents REST payload, retry on 429/503, and key-missing fail-fast.
3. Idempotent movie & mood prompt embedding persistence, source-hash skip, and backfill CLI.
4. Non-fatal post-enrichment embedding hook safety.
5. UserTasteProfile weighted centroid computation, exact undo cancellation, and guest merge.
6. PersonalizedRecommendationEngine cross-genre semantic ranking & explanation signals.
7. Solo Quick-Pick semantic mood matching without regex cue hits + Room manifest scoring.
"""

from __future__ import annotations

import math
from datetime import date
from io import StringIO
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings

from core.models import (
    Genre,
    GuestProfile,
    InteractionLog,
    Movie,
    SemanticMoodVector,
    UserTasteProfile,
)
from core.services.embeddings import (
    EmbeddingAPIError,
    EmbeddingConfigurationError,
    GeminiEmbeddingClient,
    SemanticEmbeddingService,
    build_movie_embedding_text,
    compute_weighted_centroid,
    cosine_similarity,
    l2_normalize,
)
from core.services.guest_merge import merge_guest_activity
from core.services.manifest import ManifestCompilerService
from core.services.recommendation_engine import PersonalizedRecommendationEngine
from core.services.scoring import IndividualRelevanceScorer, UserPreferenceData
from core.services.solo_quick_pick import SoloQuickPickService
from core.services.taste_engine import TasteEngineService

User = get_user_model()


def _unit_basis(dim: int, weights: dict[int, float]) -> list[float]:
    vec = [0.0] * dim
    for idx, val in weights.items():
        vec[idx] = val
    res = l2_normalize(vec)
    assert res is not None
    return res


class SemanticVectorMathTests(TestCase):
    def test_l2_normalize_and_cosine_similarity(self):
        normed = l2_normalize([3.0, 4.0])
        self.assertIsNotNone(normed)
        self.assertAlmostEqual(normed[0], 0.6, places=6)
        self.assertAlmostEqual(normed[1], 0.8, places=6)
        self.assertAlmostEqual(math.sqrt(sum(x * x for x in normed)), 1.0, places=5)

        self.assertAlmostEqual(cosine_similarity([1.0, 0.0], [1.0, 0.0]), 1.0, places=5)
        self.assertAlmostEqual(cosine_similarity([1.0, 0.0], [0.0, 1.0]), 0.0, places=5)
        self.assertAlmostEqual(cosine_similarity([1.0, 0.0], [-1.0, 0.0]), -1.0, places=5)
        self.assertIsNone(cosine_similarity([1.0, 0.0], [1.0, 0.0, 0.0]))
        self.assertIsNone(cosine_similarity([0.0, 0.0], [1.0, 0.0]))
        self.assertIsNone(cosine_similarity(None, [1.0, 0.0]))

    def test_weighted_centroid_handles_dislikes_and_exact_zero_cancellation(self):
        v_a = [1.0, 0.0, 0.0, 0.0]
        v_b = [0.0, 1.0, 0.0, 0.0]

        # Positive + disliked direction
        c = compute_weighted_centroid([(v_a, 2.0), (v_b, -1.0)])
        self.assertIsNotNone(c)
        self.assertGreater(cosine_similarity(c, v_a), 0.9)
        self.assertLess(cosine_similarity(c, v_b), -0.1)

        # Only negative signals push opposite to disliked cluster
        c_neg = compute_weighted_centroid([(v_b, -1.0)])
        self.assertIsNotNone(c_neg)
        self.assertAlmostEqual(cosine_similarity(c_neg, v_b), -1.0, places=5)

        # Exact zero weight returns None
        self.assertIsNone(compute_weighted_centroid([(v_a, 0.0)]))


class GeminiClientAndBackfillTests(TestCase):
    @override_settings(GEMINI_API_KEY="")
    def test_missing_api_key_raises_clear_configuration_error(self):
        with self.assertRaises(EmbeddingConfigurationError):
            GeminiEmbeddingClient()

    @override_settings(GEMINI_API_KEY="test-gemini-secret", GEMINI_EMBEDDING_DIMENSIONS=8)
    def test_client_payload_retries_429_and_normalizes_mrl_vectors(self):
        client = GeminiEmbeddingClient(dimensions=8, max_retries=2)

        resp_429 = MagicMock(status_code=429, headers={"Retry-After": "0.01"}, text="rate limited")
        # Unnormalized raw MRL values intentionally returned -> must be L2 normalized
        resp_200 = MagicMock(
            status_code=200,
            json=lambda: {
                "embeddings": [
                    {"values": [3.0, 4.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]},
                ]
            },
        )

        with patch("core.services.embeddings.requests.post", side_effect=[resp_429, resp_200]) as mock_post:
            with patch("core.services.embeddings.time.sleep"):
                vectors = client.embed_batch(["Dream heist mystery"])

        self.assertEqual(mock_post.call_count, 2)
        sent_headers = mock_post.call_args.kwargs["headers"]
        sent_payload = mock_post.call_args.kwargs["json"]
        self.assertEqual(sent_headers["x-goog-api-key"], "test-gemini-secret")
        self.assertEqual(sent_payload["requests"][0]["outputDimensionality"], 8)
        self.assertEqual(sent_payload["requests"][0]["taskType"], "SEMANTIC_SIMILARITY")
        self.assertAlmostEqual(vectors[0][0], 0.6, places=6)
        self.assertAlmostEqual(vectors[0][1], 0.8, places=6)

    @override_settings(GEMINI_API_KEY="test-gemini-secret", GEMINI_EMBEDDING_DIMENSIONS=8)
    def test_client_raises_on_dimension_mismatch(self):
        client = GeminiEmbeddingClient(dimensions=8, max_retries=0)
        bad_resp = MagicMock(
            status_code=200,
            json=lambda: {"embeddings": [{"values": [1.0, 2.0]}]},
        )
        with patch("core.services.embeddings.requests.post", return_value=bad_resp):
            with self.assertRaises(EmbeddingAPIError):
                client.embed_batch(["test"])

    @override_settings(GEMINI_API_KEY="test-gemini-secret", GEMINI_EMBEDDING_DIMENSIONS=8)
    def test_embed_movies_and_backfill_command_idempotency(self):
        g_scifi = Genre.objects.create(tmdb_id=878, name="Science Fiction")
        movie = Movie.objects.create(
            tmdb_id=91001,
            title="Inception",
            overview="A thief steals corporate secrets through dream-sharing technology.",
            poster_path="/inception.jpg",
            release_date=date(2010, 7, 16),
            original_language="en",
            rating=8.8,
            vote_count=30000,
            display_ready=True,
            recommendable=True,
            provenance="tmdb_catalogue",
            credits_summary={"directors": [{"name": "Christopher Nolan", "job": "Director"}]},
        )
        movie.genres.add(g_scifi)

        doc_text = build_movie_embedding_text(movie)
        self.assertIn("Inception (2010)", doc_text)
        self.assertIn("Christopher Nolan", doc_text)

        def _fake_post(url, headers=None, json=None, timeout=None):
            reqs = json["requests"]
            return MagicMock(
                status_code=200,
                json=lambda: {
                    "embeddings": [{"values": [1.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]} for _ in reqs]
                },
            )

        with patch("core.services.embeddings.requests.post", side_effect=_fake_post) as mock_post:
            out = StringIO()
            call_command("backfill_embeddings", "--sleep", "0", stdout=out)
            movie.refresh_from_db()
            self.assertIsNotNone(movie.semantic_embedding)
            self.assertEqual(len(movie.semantic_embedding), 8)
            self.assertTrue(SemanticMoodVector.objects.filter(mood_key="mind_blown").exists())
            first_calls = mock_post.call_count
            self.assertGreaterEqual(first_calls, 2)

            # Second run must skip unchanged movie and mood prompts with 0 HTTP calls
            out2 = StringIO()
            call_command("backfill_embeddings", "--sleep", "0", stdout=out2)
            self.assertEqual(mock_post.call_count, first_calls)
            self.assertIn("pending=0", out2.getvalue())

            # Updating overview invalidates source hash and triggers re-embed on next run
            Movie.objects.filter(id=movie.id).update(overview="Updated deeper dream labyrinth synopsis.")
            call_command("backfill_embeddings", "--skip-moods", "--sleep", "0", stdout=StringIO())
            self.assertEqual(mock_post.call_count, first_calls + 1)

    @override_settings(GEMINI_API_KEY="")
    def test_backfill_command_without_key_and_safe_enrichment_hook(self):
        movie = Movie.objects.create(
            tmdb_id=91002,
            title="Unembedded Film",
            overview="Plot details",
            display_ready=True,
            recommendable=True,
            provenance="tmdb_catalogue",
        )
        self.assertFalse(SemanticEmbeddingService.maybe_embed_movie_after_enrichment(movie))
        with self.assertRaises(CommandError):
            call_command("backfill_embeddings")

    @override_settings(GEMINI_API_KEY="test-gemini-secret", GEMINI_EMBEDDING_DIMENSIONS=8)
    def test_enrichment_embedding_hook_is_non_fatal_on_api_failure(self):
        movie = Movie.objects.create(
            tmdb_id=91003,
            title="Transient Failure Film",
            overview="Plot details",
            display_ready=True,
            recommendable=True,
            provenance="tmdb_catalogue",
        )
        with patch("core.services.embeddings.requests.post", side_effect=RuntimeError("network down")):
            self.assertFalse(SemanticEmbeddingService.maybe_embed_movie_after_enrichment(movie))


class SemanticRankingIntegrationTests(TestCase):
    def setUp(self):
        self.g_scifi = Genre.objects.create(tmdb_id=878, name="Science Fiction")
        self.g_drama = Genre.objects.create(tmdb_id=18, name="Drama")
        self.g_comedy = Genre.objects.create(tmdb_id=35, name="Comedy")

        # Orthogonal semantic clusters in 8-dim space:
        # dim 0: mind-bending time/dream cluster
        # dim 1: grounded relationship drama cluster
        # dim 2: broad comedy cluster
        self.vec_mind = _unit_basis(8, {0: 1.0})
        self.vec_mind_close = _unit_basis(8, {0: 0.95, 1: 0.15})
        self.vec_drama_other = _unit_basis(8, {1: 1.0})
        self.vec_comedy = _unit_basis(8, {2: 1.0})

        self.seed_scifi = Movie.objects.create(
            tmdb_id=92001,
            title="Recursive Dream",
            overview="Dream within a dream.",
            poster_path="/p1.jpg",
            rating=8.2,
            vote_count=2000,
            release_date=date(2015, 1, 1),
            original_language="en",
            display_ready=True,
            recommendable=True,
            provenance="tmdb_catalogue",
            credits_summary={"runtime": 120},
            semantic_embedding=self.vec_mind,
            tmdb_genre_ids=[878],
        )
        self.seed_scifi.genres.add(self.g_scifi)

        # Cross-genre Drama that semantically belongs to the mind-bending cluster (NO SciFi genre or cue words!)
        self.cross_genre_drama = Movie.objects.create(
            tmdb_id=92002,
            title="Quiet Puzzle Box",
            overview="An intimate dinner party among friends spirals when reality fractures outside.",
            poster_path="/p2.jpg",
            rating=7.9,
            vote_count=1200,
            release_date=date(2018, 1, 1),
            original_language="en",
            display_ready=True,
            recommendable=True,
            provenance="tmdb_catalogue",
            credits_summary={"runtime": 95},
            semantic_embedding=self.vec_mind_close,
            tmdb_genre_ids=[18],
        )
        self.cross_genre_drama.genres.add(self.g_drama)

        self.unrelated_drama = Movie.objects.create(
            tmdb_id=92003,
            title="Town Bakery",
            overview="Two bakers compete at the county fair.",
            poster_path="/p3.jpg",
            rating=8.0,
            vote_count=1500,
            release_date=date(2019, 1, 1),
            original_language="en",
            display_ready=True,
            recommendable=True,
            provenance="tmdb_catalogue",
            credits_summary={"runtime": 100},
            semantic_embedding=self.vec_drama_other,
            tmdb_genre_ids=[18],
        )
        self.unrelated_drama.genres.add(self.g_drama)

    def test_taste_engine_computes_semantic_centroid_cancels_undo_and_boosts_recs(self):
        user = User.objects.create_user(username="sem_user", password="pw")
        log = InteractionLog.objects.create(
            user=user,
            movie=self.seed_scifi,
            event_type="solo_watch_tonight",
            weight=2.5,
            processing_status="pending",
        )
        TasteEngineService.sync_pending_taste_profile(user)
        profile = UserTasteProfile.objects.get(user=user)
        self.assertIsNotNone(profile.semantic_embedding)
        self.assertGreater(cosine_similarity(profile.semantic_embedding, self.vec_mind), 0.99)

        # PersonalizedRecommendationEngine ranks semantically close cross_genre_drama above unrelated_drama
        recs = PersonalizedRecommendationEngine.get_recommendations(
            user, limit=5, apply_diversity=False, shelf_context="solo_quick_pick"
        )
        rec_ids = [m.id for m in recs["movies"]]
        self.assertIn(self.cross_genre_drama.id, rec_ids)
        self.assertLess(
            rec_ids.index(self.cross_genre_drama.id),
            rec_ids.index(self.unrelated_drama.id),
        )
        close_obj = next(m for m in recs["movies"] if m.id == self.cross_genre_drama.id)
        self.assertIn("thematic plot similarity", close_obj.explanation["matched_signals"])

        # Undoing resets semantic_embedding cleanly to None (zero residue)
        InteractionLog.objects.create(
            user=user,
            movie=self.seed_scifi,
            event_type="undo",
            weight=-2.5,
            metadata={"undone_reaction": "solo_watch_tonight", "undone_log_id": str(log.id)},
            processing_status="pending",
        )
        TasteEngineService.sync_pending_taste_profile(user)
        profile.refresh_from_db()
        self.assertIsNone(profile.semantic_embedding)

    def test_guest_conversion_merges_semantic_embedding_via_ledger(self):
        perm = User.objects.create_user(username="sem_perm", password="pw")
        guest = User.objects.create_user(username="sem_guest", password="pw")
        GuestProfile.objects.create(user=guest, is_claimed=False)
        InteractionLog.objects.create(
            user=guest,
            movie=self.seed_scifi,
            event_type="solo_shortlist",
            weight=1.0,
            processing_status="pending",
        )
        TasteEngineService.sync_pending_taste_profile(guest)
        merge_guest_activity(guest, perm)

        perm_tp = UserTasteProfile.objects.get(user=perm)
        self.assertIsNotNone(perm_tp.semantic_embedding)
        self.assertGreater(cosine_similarity(perm_tp.semantic_embedding, self.vec_mind), 0.99)

    def test_solo_quick_pick_uses_semantic_mood_vector_for_cross_genre_match(self):
        SemanticMoodVector.objects.create(
            mood_key="mind_blown",
            prompt_text="mind bending puzzles",
            embedding=self.vec_mind,
            embedding_model="gemini-embedding-001:8",
        )
        filters = SoloQuickPickService.parse_filters({"mood": "mind_blown", "genres": "Drama"})
        res = SoloQuickPickService.get_deck(user=None, filters=filters)
        ids = [m.id for m in res["movies"]]
        # Quiet Puzzle Box has only Drama genre and no regex cues, yet qualifies & ranks via semantic mood
        self.assertIn(self.cross_genre_drama.id, ids)
        self.assertNotIn(self.unrelated_drama.id, ids)

    def test_room_scoring_and_manifest_respect_semantic_embeddings_with_phase1_compat(self):
        SemanticMoodVector.objects.create(
            mood_key="mind-bending",
            prompt_text="surreal mind-bending puzzle",
            embedding=self.vec_mind,
            embedding_model="gemini-embedding-001:8",
        )
        scorer = IndividualRelevanceScorer()
        prefs_with_sem = UserPreferenceData(
            moods=["mind-bending"],
            semantic_embedding=self.vec_mind,
            semantic_mood_vector=self.vec_mind,
        )
        prefs_plain = UserPreferenceData(moods=["mind-bending"])

        res_close = scorer.score(self.cross_genre_drama, prefs_with_sem)
        res_other = scorer.score(self.unrelated_drama, prefs_with_sem)
        self.assertGreater(res_close.s_learned, 0.0)
        self.assertLessEqual(res_other.s_learned, 0.0)
        self.assertGreater(res_close.s_tone, res_other.s_tone)
        self.assertGreater(res_close.relevance, res_other.relevance)

        # Without semantic vectors, scoring stays unchanged from Phase 1
        res_plain = scorer.score(self.cross_genre_drama, prefs_plain)
        self.assertEqual(res_plain.s_learned, 0.0)

        # Verify ManifestCompilerService hydrates semantic embeddings cleanly for a 16+ pool
        pool = [self.cross_genre_drama, self.unrelated_drama]
        for idx in range(14):
            pool.append(
                Movie.objects.create(
                    tmdb_id=93000 + idx,
                    title=f"Filler Film {idx}",
                    rating=7.0,
                    vote_count=500,
                    release_date=date(2020, 1, 1),
                    display_ready=True,
                    recommendable=True,
                    provenance="tmdb_catalogue",
                    semantic_embedding=self.vec_comedy,
                )
            )

        host = User.objects.create_user(username="sem_host", password="pw")
        guest = User.objects.create_user(username="sem_guest_room", password="pw")
        UserTasteProfile.objects.create(
            user=host,
            emotional_tonality=["mind-bending"],
            learned_weights={"genres": {"Drama": 0.5}},
            semantic_embedding=self.vec_mind,
        )
        UserTasteProfile.objects.create(
            user=guest,
            emotional_tonality=["mind-bending"],
            learned_weights={"genres": {"Drama": 0.5}},
            semantic_embedding=self.vec_mind,
        )
        host_prefs = ManifestCompilerService._extract_user_preference_data({}, user=host)
        guest_prefs = ManifestCompilerService._extract_user_preference_data({}, user=guest)
        manifest = ManifestCompilerService.compile_manifest(
            candidates=pool,
            host_prefs=host_prefs,
            guest_prefs=guest_prefs,
            host_user=host,
            guest_user=guest,
        )
        top_consensus = next(c for c in manifest if c["slot_type"] == "consensus")
        self.assertEqual(top_consensus["movie_id"], self.cross_genre_drama.id)
