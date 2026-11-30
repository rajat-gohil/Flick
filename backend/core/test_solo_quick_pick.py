from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from core.models import Genre, Movie

User = get_user_model()


class SoloQuickPickViewTests(TestCase):
    def setUp(self):
        from django.core.cache import cache

        cache.clear()
        self.addCleanup(cache.clear)
        self.client = APIClient()
        self.url = reverse("solo-quick-pick")
        self.user = User.objects.create_user(
            username="solo_tester",
            email="solo@example.com",
            password="Password123!",
        )
        self.action = Genre.objects.create(name="Action", tmdb_id=28)
        self.drama = Genre.objects.create(name="Drama", tmdb_id=18)

        self.movies = []
        for idx in range(1, 15):
            runtime = 90 + (idx * 5) if idx <= 12 else None
            movie = Movie.objects.create(
                title=f"Solo Film {idx}",
                overview=f"Overview {idx}",
                rating=8.5 - (idx * 0.1),
                vote_count=1000 - idx,
                credits_summary={"runtime": runtime} if runtime is not None else {},
                poster_path=f"/poster_{idx}.jpg",
                tmdb_id=5000 + idx,
            )
            movie.genres.add(self.action if idx % 2 == 0 else self.drama)
            self.movies.append(movie)

    def test_guest_uses_local_catalogue_and_default_limit_10(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["success"])
        self.assertEqual(response.data["count"], 10)
        self.assertEqual(len(response.data["movies"]), 10)
        self.assertFalse(response.data["personalized"])

    def test_limit_clamped_between_10_and_12(self):
        res_low = self.client.get(self.url, {"limit": "3"})
        self.assertEqual(res_low.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_low.data["movies"]), 10)

        res_high = self.client.get(self.url, {"limit": "50"})
        self.assertEqual(res_high.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_high.data["movies"]), 12)

        res_invalid = self.client.get(self.url, {"limit": "abc"})
        self.assertEqual(res_invalid.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_invalid.data["movies"]), 10)

    def test_runtime_filter_excludes_unknown_and_out_of_bound_runtimes(self):
        # Movie 1..4 have runtimes 95, 100, 105, 110; Movie 13 & 14 have runtime=None
        res = self.client.get(self.url, {"max_runtime": "110"})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        returned_ids = [m["id"] for m in res.data["movies"]]
        self.assertEqual(len(returned_ids), 4)
        for m in res.data["movies"]:
            self.assertIsNotNone(m["runtime"])
            self.assertGreater(m["runtime"], 0)
            self.assertLessEqual(m["runtime"], 110)

    def test_invalid_max_runtime_is_ignored_safely(self):
        res_out_of_bounds = self.client.get(self.url, {"max_runtime": "20"})
        self.assertEqual(res_out_of_bounds.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_out_of_bounds.data["movies"]), 10)

        res_non_int = self.client.get(self.url, {"max_runtime": "fast"})
        self.assertEqual(res_non_int.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_non_int.data["movies"]), 10)

    def test_zero_results_returns_empty_without_fabrication(self):
        res = self.client.get(self.url, {"max_runtime": "30"})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["count"], 0)
        self.assertEqual(res.data["movies"], [])

    def test_exclude_ids_validated_and_capped_at_100(self):
        excluded = ",".join(str(m.id) for m in self.movies[:6])
        res = self.client.get(self.url, {"exclude_ids": f"{excluded},bad,-5"})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        returned_ids = {m["id"] for m in res.data["movies"]}
        for m in self.movies[:6]:
            self.assertNotIn(m.id, returned_ids)
        self.assertEqual(len(returned_ids), 8)

    def test_authenticated_user_with_preference_history_uses_personalized(self):
        self.client.force_authenticate(user=self.user)
        with patch(
            "core.services.recommendation_engine.PersonalizedRecommendationEngine.get_recommendations"
        ) as mock_recs:
            mock_recs.return_value = {
                "confidence": "HIGH",
                "movies": self.movies[:3],
            }
            res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data["personalized"])
        self.assertEqual(res.data["confidence"], "HIGH")
        self.assertEqual(len(res.data["movies"]), 10)

    def test_authenticated_user_cold_start_falls_back(self):
        self.client.force_authenticate(user=self.user)
        with patch(
            "core.services.recommendation_engine.PersonalizedRecommendationEngine.get_recommendations"
        ) as mock_recs:
            mock_recs.return_value = {
                "confidence": "COLD_START",
                "movies": [],
            }
            res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data["personalized"])
        self.assertEqual(res.data["confidence"], "COLD_START")
        self.assertEqual(len(res.data["movies"]), 10)

    def test_recommendation_engine_expected_failure_falls_back(self):
        self.client.force_authenticate(user=self.user)
        with patch(
            "core.services.recommendation_engine.PersonalizedRecommendationEngine.get_recommendations",
            side_effect=RuntimeError("Engine unavailable"),
        ):
            res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data["personalized"])
        self.assertEqual(len(res.data["movies"]), 10)

    def test_genre_filter_and_scifi_alias(self):
        scifi = Genre.objects.get_or_create(tmdb_id=878, defaults={"name": "Science Fiction"})[0]
        scifi_movie = Movie.objects.create(
            title="Orbit Station",
            overview="Sci-Fi classic",
            rating=9.1,
            vote_count=1500,
            credits_summary={"runtime": 115},
            poster_path="/orbit.jpg",
            tmdb_id=9901,
        )
        scifi_movie.genres.add(scifi)

        res = self.client.get(self.url, {"genres": "Sci-Fi"})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual([m["id"] for m in res.data["movies"]], [scifi_movie.id])

        action_res = self.client.get(self.url, {"genres": "Action"})
        self.assertEqual(action_res.status_code, status.HTTP_200_OK)
        self.assertEqual(action_res.data["count"], 7)

    def test_duplicate_exclude_ids_and_100_unique_cap(self):
        # 105 duplicate IDs of movie[0] followed by movie[1] should still exclude both
        dups = ",".join([str(self.movies[0].id)] * 105 + [str(self.movies[1].id)])
        res = self.client.get(self.url, {"exclude_ids": dups})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        returned_ids = {m["id"] for m in res.data["movies"]}
        self.assertNotIn(self.movies[0].id, returned_ids)
        self.assertNotIn(self.movies[1].id, returned_ids)

        # More than 100 unique IDs caps at first 100 unique excluded IDs
        excess_unique = ",".join(
            [str(100000 + i) for i in range(100)] + [str(self.movies[0].id)]
        )
        res_cap = self.client.get(self.url, {"exclude_ids": excess_unique})
        self.assertEqual(res_cap.status_code, status.HTTP_200_OK)
        self.assertEqual(res_cap.data["count"], 10)

    def test_runtime_none_accepted_when_no_limit_and_bad_runtime_excluded_with_limit(self):
        zero_rt = Movie.objects.create(
            title="Zero Runtime",
            overview="Invalid zero",
            rating=9.5,
            vote_count=2000,
            credits_summary={"runtime": 0},
            tmdb_id=9902,
        )
        res_no_limit = self.client.get(self.url)
        self.assertEqual(res_no_limit.status_code, status.HTTP_200_OK)
        # Movie 13/14 (None runtime) and zero_rt are included in candidate pool when no limit
        self.assertIn(zero_rt.id, [m["id"] for m in res_no_limit.data["movies"]])

        res_with_limit = self.client.get(self.url, {"max_runtime": "120"})
        self.assertEqual(res_with_limit.status_code, status.HTTP_200_OK)
        self.assertNotIn(zero_rt.id, [m["id"] for m in res_with_limit.data["movies"]])

    def test_database_error_not_swallowed(self):
        from django.db import DatabaseError

        self.client.force_authenticate(user=self.user)
        with patch(
            "core.services.recommendation_engine.PersonalizedRecommendationEngine.get_recommendations",
            side_effect=DatabaseError("DB down"),
        ):
            with self.assertRaises(DatabaseError):
                self.client.get(self.url)

    def test_empty_personalized_results_triggers_fallback(self):
        self.client.force_authenticate(user=self.user)
        with patch(
            "core.services.recommendation_engine.PersonalizedRecommendationEngine.get_recommendations"
        ) as mock_recs:
            mock_recs.return_value = {
                "confidence": "HIGH",
                "movies": [],
            }
            res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data["personalized"])
        self.assertEqual(res.data["confidence"], "COLD_START")
        self.assertEqual(res.data["count"], 10)

    def test_combined_genre_and_runtime_filters(self):
        # Movies with even index 2, 4 have Action and runtimes 100, 110
        res = self.client.get(self.url, {"genres": "Action", "max_runtime": "110"})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["count"], 2)
        for m in res.data["movies"]:
            self.assertIn("Action", m["genres"])
            self.assertLessEqual(m["runtime"], 110)

    def test_genuinely_empty_database_returns_empty_without_fabrication(self):
        Movie.objects.all().delete()
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data["success"])
        self.assertEqual(res.data["count"], 0)
        self.assertEqual(res.data["movies"], [])

    def test_personalized_results_preserve_grounded_explanation_without_fabricating_fallback(self):
        self.client.force_authenticate(user=self.user)
        m1 = self.movies[0]
        m2 = self.movies[1]
        with patch(
            "core.services.recommendation_engine.PersonalizedRecommendationEngine.get_recommendations"
        ) as mock_recs:
            mock_recs.return_value = {
                "confidence": "HIGH",
                "movies": [
                    {
                        "id": m1.id,
                        "explanation": {
                            "reason": "Because you liked Action thrillers",
                            "confidence": "HIGH",
                            "matched_signals": ["Action"],
                        },
                    },
                    {
                        "id": m2.id,
                        "explanation": {
                            "reason": "   ",
                            "confidence": "HIGH",
                            "matched_signals": [],
                        },
                    },
                ],
            }
            res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data["personalized"])
        by_id = {row["id"]: row for row in res.data["movies"]}
        self.assertEqual(by_id[m1.id].get("explanation", {}).get("reason"), "Because you liked Action thrillers")
        self.assertNotIn("explanation", by_id[m2.id])
        # Fallback movies past m1/m2 do not receive fabricated explanations
        fallback_movie = next(row for row in res.data["movies"] if row["id"] not in (m1.id, m2.id))
        self.assertNotIn("explanation", fallback_movie)


class SoloQuickPickRetrievalAndMoodTests(TestCase):
    def setUp(self):
        from django.core.cache import cache

        cache.clear()
        self.addCleanup(cache.clear)
        self.client = APIClient()
        self.url = reverse("solo-quick-pick")
        self.user = User.objects.create_user(
            username="solo_mood_tester",
            email="mood@example.com",
            password="Password123!",
        )

        self.g_anim = Genre.objects.create(name="Animation", tmdb_id=16)
        self.g_comedy = Genre.objects.create(name="Comedy", tmdb_id=35)
        self.g_family = Genre.objects.create(name="Family", tmdb_id=10751)
        self.g_action = Genre.objects.create(name="Action", tmdb_id=28)
        self.g_thriller = Genre.objects.create(name="Thriller", tmdb_id=53)
        self.g_horror = Genre.objects.create(name="Horror", tmdb_id=27)
        self.g_scifi = Genre.objects.create(name="Science Fiction", tmdb_id=878)
        self.g_mystery = Genre.objects.create(name="Mystery", tmdb_id=9648)
        self.g_drama = Genre.objects.create(name="Drama", tmdb_id=18)

        from datetime import date
        from core.models import MovieKeyword, MovieTag

        self.kw_mind = MovieKeyword.objects.create(name="time loop", tmdb_id=1001)
        self.tag_intense = MovieTag.objects.create(name="intense")

        def make_movie(title, overview, genres, *, lang="en", rel=date(2022, 5, 1), rt=105, rating=7.8, votes=1200, tmdb_id=7000):
            m = Movie.objects.create(
                title=title,
                overview=overview,
                original_language=lang,
                release_date=rel,
                credits_summary={"runtime": rt} if rt is not None else {},
                rating=rating,
                vote_count=votes,
                poster_path=f"/{tmdb_id}.jpg",
                tmdb_id=tmdb_id,
                provenance="tmdb_catalogue",
                display_ready=True,
                recommendable=True,
            )
            m.genres.add(*genres)
            return m

        self.m_anim_comedy = make_movie(
            "Sunny Duck",
            "A funny and heartwarming whimsical misadventure.",
            [self.g_anim, self.g_comedy, self.g_family],
            tmdb_id=7001,
            rt=92,
            rating=8.1,
        )
        self.m_anim_horror = make_movie(
            "Nightmare Manor",
            "A cursed ghost haunts an eerie paranormal castle.",
            [self.g_anim, self.g_horror],
            tmdb_id=7002,
            rt=88,
            rating=7.7,
        )
        self.m_anim_thriller = make_movie(
            "Shadow Line",
            "An assassin faces an undercover chase in a dark city.",
            [self.g_anim, self.g_thriller],
            tmdb_id=7003,
            rt=95,
            rating=7.9,
        )
        self.m_live_horror = make_movie(
            "The Quiet Haunting",
            "Supernatural terror stalks a family.",
            [self.g_horror, self.g_mystery],
            tmdb_id=7004,
            rt=110,
            rating=7.6,
        )
        self.m_live_thriller = make_movie(
            "Red Extraction",
            "High adrenaline heist and escape mission.",
            [self.g_action, self.g_thriller],
            tmdb_id=7005,
            rt=118,
            rating=8.0,
        )
        self.m_mind_scifi = make_movie(
            "Paradox Echo",
            "A physicist trapped in a parallel dimension simulation.",
            [self.g_scifi, self.g_mystery],
            tmdb_id=7006,
            rel=date(2014, 10, 1),
            rt=132,
            rating=8.4,
        )
        self.m_mind_scifi.keywords.add(self.kw_mind)
        self.m_mind_scifi.tags.add(self.tag_intense)

        self.m_hindi_thriller = make_movie(
            "Drishyam Edge",
            "Twisty conspiracy and dark secret investigation.",
            [self.g_thriller, self.g_drama],
            lang="hi",
            rel=date(2015, 7, 31),
            rt=160,
            rating=8.3,
            tmdb_id=7007,
        )
        self.m_classic_comedy = make_movie(
            "Golden Laughs",
            "Charming comedy about friendship.",
            [self.g_comedy],
            lang="en",
            rel=date(1985, 6, 15),
            rt=94,
            rating=7.9,
            tmdb_id=7008,
        )
        self.m_unknown_rt_horror = make_movie(
            "Cryptic Mist",
            "Haunted forest nightmare.",
            [self.g_horror],
            lang="en",
            rel=date(2023, 3, 1),
            rt=None,
            rating=7.5,
            tmdb_id=7009,
        )

    def test_mood_mappings_and_intensity_filter_and_rank_accurately(self):
        res_light = self.client.get(self.url, {"mood": "laughing_light", "intensity": "light"})
        self.assertEqual(res_light.status_code, status.HTTP_200_OK)
        light_ids = [m["id"] for m in res_light.data["movies"]]
        self.assertIn(self.m_anim_comedy.id, light_ids)
        self.assertIn(self.m_classic_comedy.id, light_ids)
        self.assertNotIn(self.m_live_horror.id, light_ids)
        self.assertNotIn(self.m_anim_horror.id, light_ids)

        res_unsettled = self.client.get(self.url, {"mood": "unsettled_haunted", "intensity": "heavy"})
        unsettled_ids = [m["id"] for m in res_unsettled.data["movies"]]
        self.assertIn(self.m_anim_horror.id, unsettled_ids)
        self.assertIn(self.m_live_horror.id, unsettled_ids)
        self.assertNotIn(self.m_anim_comedy.id, unsettled_ids)

        res_thrilled = self.client.get(self.url, {"mood": "thrilled_pumped"})
        thrilled_ids = [m["id"] for m in res_thrilled.data["movies"]]
        self.assertIn(self.m_live_thriller.id, thrilled_ids)
        self.assertIn(self.m_anim_thriller.id, thrilled_ids)

        res_mind = self.client.get(self.url, {"mood": "mind_blown"})
        mind_ids = [m["id"] for m in res_mind.data["movies"]]
        self.assertEqual(mind_ids[0], self.m_mind_scifi.id)

    def test_animation_and_genre_intersection_uses_strict_and_semantics(self):
        # Animation + Horror must exclude Sunny Duck (Animation+Comedy) & The Quiet Haunting (Horror only)
        res_ah = self.client.get(self.url, {"genres": "Animation,Horror"})
        self.assertEqual(res_ah.status_code, status.HTTP_200_OK)
        self.assertEqual([m["id"] for m in res_ah.data["movies"]], [self.m_anim_horror.id])
        self.assertEqual(res_ah.data["pool_info"]["shortage_reason"], "narrow_filters")
        self.assertTrue(
            any(opt["filter"] == "genres" for opt in res_ah.data["pool_info"]["relaxation_options"])
        )

        # Animation + Thriller
        res_at = self.client.get(self.url, {"genres": "Animation,Thriller"})
        self.assertEqual([m["id"] for m in res_at.data["movies"]], [self.m_anim_thriller.id])

        # Format filter: Animation vs Live Action
        res_anim_fmt = self.client.get(self.url, {"media_format": "animation"})
        anim_ids = {m["id"] for m in res_anim_fmt.data["movies"]}
        self.assertEqual(anim_ids, {self.m_anim_comedy.id, self.m_anim_horror.id, self.m_anim_thriller.id})

        res_live_fmt = self.client.get(self.url, {"media_format": "live_action"})
        live_ids = {m["id"] for m in res_live_fmt.data["movies"]}
        self.assertNotIn(self.m_anim_comedy.id, live_ids)
        self.assertNotIn(self.m_anim_horror.id, live_ids)
        self.assertIn(self.m_live_thriller.id, live_ids)

    def test_language_era_and_combined_constraints(self):
        res_hi = self.client.get(self.url, {"language": "hi", "era": "2010s"})
        self.assertEqual([m["id"] for m in res_hi.data["movies"]], [self.m_hindi_thriller.id])

        res_classic = self.client.get(self.url, {"era": "classic"})
        self.assertEqual([m["id"] for m in res_classic.data["movies"]], [self.m_classic_comedy.id])

    def test_missing_runtime_metadata_reported_honestly_and_never_faked(self):
        # Create additional unknown-runtime films so known_runtime_count=0 under filtered subset
        Movie.objects.filter(id=self.m_live_horror.id).update(credits_summary={})
        Movie.objects.filter(id=self.m_anim_horror.id).update(credits_summary={})

        res = self.client.get(self.url, {"genres": "Horror", "max_runtime": "90"})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["count"], 0)
        self.assertEqual(res.data["movies"], [])
        pool_info = res.data["pool_info"]
        self.assertEqual(pool_info["shortage_reason"], "missing_runtime_metadata")
        self.assertEqual(pool_info["known_runtime_count"], 0)
        self.assertEqual(pool_info["unknown_runtime_count"], 3)
        self.assertEqual(pool_info["pre_runtime_count"], 3)
        self.assertIn("Runtime data", pool_info["message"])
        self.assertEqual(pool_info["relaxation_options"][0]["filter"], "max_runtime")
        self.assertEqual(pool_info["relaxation_options"][0]["estimated_count"], 3)

    def test_personalized_constraints_applied_before_merging_and_meta_only(self):
        from core.models import InteractionLog
        from core.services.taste_engine import TasteEngineService

        # User with unsynced interaction history but empty learned_weights reports honest COLD_START
        InteractionLog.objects.create(
            user=self.user,
            movie=self.m_live_thriller,
            event_type="swipe_like",
        )
        self.client.force_authenticate(user=self.user)
        unsynced_meta = self.client.get(self.url, {"meta_only": "1"})
        self.assertEqual(unsynced_meta.status_code, status.HTTP_200_OK)
        self.assertFalse(unsynced_meta.data["has_taste_history"])
        self.assertEqual(unsynced_meta.data["confidence"], "COLD_START")

        # Once taste profile weights exist -> meta_only reports has_taste_history=True
        TasteEngineService.recompute_user_taste_profile(self.user)
        meta_res = self.client.get(self.url, {"meta_only": "1"})
        self.assertEqual(meta_res.status_code, status.HTTP_200_OK)
        self.assertTrue(meta_res.data["has_taste_history"])
        self.assertEqual(meta_res.data["confidence"], "LOW")
        self.assertGreaterEqual(meta_res.data["runtime_available_count"], 1)

        # Personalized hits violating language='hi' must be filtered out before keeping
        with patch(
            "core.services.recommendation_engine.PersonalizedRecommendationEngine.get_recommendations"
        ) as mock_recs:
            mock_recs.return_value = {
                "confidence": "HIGH",
                "movies": [self.m_anim_comedy, self.m_hindi_thriller],
            }
            res = self.client.get(self.url, {"language": "hi"})
        self.assertEqual([m["id"] for m in res.data["movies"]], [self.m_hindi_thriller.id])
        self.assertTrue(res.data["personalized"])

        # Explicit surprise mode bypasses personalized history
        res_surprise = self.client.get(self.url, {"mode": "surprise"})
        self.assertFalse(res_surprise.data["personalized"])
        self.assertEqual(res_surprise.data["confidence"], "COLD_START")

    def test_cold_start_diversity_avoids_single_genre_monopoly(self):
        # Seed 10 higher-rated Comedy movies (>9.0) and 4 lower-rated Sci-Fi movies (8.0)
        from datetime import date

        for i in range(10):
            m = Movie.objects.create(
                title=f"Top Comedy {i}",
                overview="Comedy film",
                original_language="en",
                release_date=date(2021, 1, 1),
                rating=9.2 - (i * 0.02),
                vote_count=5000,
                poster_path=f"/c{i}.jpg",
                tmdb_id=8100 + i,
                provenance="tmdb_catalogue",
                display_ready=True,
                recommendable=True,
            )
            m.genres.add(self.g_comedy)

        res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["count"], 10)
        titles = [m["title"] for m in res.data["movies"]]
        # Because diversity caps primary genre at 3 when other genres exist, Top Comedy doesn't take all 10 slots
        comedy_only_top10 = sum(1 for t in titles if t.startswith("Top Comedy"))
        self.assertLess(comedy_only_top10, 10)

    def test_filtered_deck_stays_personalized_beyond_unfiltered_top_50_and_excludes_swiped(self):
        """
        Returning user filtering e.g. ?language=hi gets personalized taste ranking over
        Hindi candidates even when global unfiltered top-50 consists purely of English films,
        and previously swiped/matched movies are excluded from the deck.
        """
        from datetime import date
        from core.models import InteractionLog, Match, Session, Swipe, UserTasteProfile

        scifi = Genre.objects.get_or_create(tmdb_id=878, defaults={"name": "Science Fiction"})[0]
        UserTasteProfile.objects.create(
            user=self.user,
            learned_weights={
                "genres": {"Science Fiction": 6.0, "Comedy": -2.0},
                "tags": {},
                "keywords": {},
                "directors": {"Rajkumar Hirani": 3.0},
                "cast": {},
            },
        )
        for i in range(10):
            m_en = Movie.objects.create(
                title=f"English SciFi Giant {i}",
                overview="Space odyssey",
                original_language="en",
                release_date=date(2021, 1, 1),
                rating=9.5 - i * 0.01,
                vote_count=10000,
                poster_path=f"/enscifi_{i}.jpg",
                tmdb_id=95000 + i,
                provenance="tmdb_catalogue",
                display_ready=True,
                recommendable=True,
            )
            m_en.genres.add(scifi)
            if i == 0:
                InteractionLog.objects.create(
                    user=self.user,
                    movie=m_en,
                    event_type="superlike",
                    weight=3.0,
                    processing_status="processed",
                )

        # Ensure >55 English films outscore Hindi films globally
        for i in range(55):
            m_extra = Movie.objects.create(
                title=f"English Fill {i}",
                overview="Sci-Fi fill",
                original_language="en",
                release_date=date(2021, 1, 1),
                rating=9.0 - i * 0.01,
                vote_count=8000,
                poster_path=f"/enfill_{i}.jpg",
                tmdb_id=96000 + i,
                provenance="tmdb_catalogue",
                display_ready=True,
                recommendable=True,
            )
            m_extra.genres.add(scifi)

        hi_scifi = Movie.objects.create(
            title="Hindi SciFi Match",
            overview="Futuristic Indian sci-fi",
            original_language="hi",
            release_date=date(2022, 1, 1),
            rating=7.4,
            vote_count=1200,
            poster_path="/hiscifi.jpg",
            tmdb_id=97001,
            provenance="tmdb_catalogue",
            display_ready=True,
            recommendable=True,
        )
        hi_scifi.genres.add(scifi)

        hi_comedy = Movie.objects.create(
            title="Hindi Disliked Genre",
            overview="Comedy film",
            original_language="hi",
            release_date=date(2022, 1, 1),
            rating=8.2,
            vote_count=2000,
            poster_path="/hicom.jpg",
            tmdb_id=97002,
            provenance="tmdb_catalogue",
            display_ready=True,
            recommendable=True,
        )
        hi_comedy.genres.add(self.g_comedy)

        # m_hindi_thriller from setUp is matched -> must be excluded automatically
        sess = Session.objects.create(code="SOLOEX", host=self.user)
        Match.objects.create(session=sess, movie=self.m_hindi_thriller)
        Swipe.objects.create(session=sess, user=self.user, movie=self.m_anim_comedy, reaction=Swipe.DISLIKE)

        self.client.force_authenticate(user=self.user)
        res = self.client.get(self.url, {"language": "hi"})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data["personalized"])
        self.assertNotEqual(res.data["confidence"], "COLD_START")

        returned_ids = [m["id"] for m in res.data["movies"]]
        self.assertNotIn(self.m_hindi_thriller.id, returned_ids)
        self.assertIn(hi_scifi.id, returned_ids)
        if hi_comedy.id in returned_ids:
            self.assertLess(returned_ids.index(hi_scifi.id), returned_ids.index(hi_comedy.id))

    def test_solo_quick_pick_feedback_shortlist_pass_watch_tonight_and_undo(self):
        """
        Solo Quick-Pick shortlist (+1.0), contextual pass (-0.4), watch_tonight (+2.5),
        and undo update UserTasteProfile cleanly without retries/double-counting or permanently
        banning contextually passed titles.
        """
        from core.models import InteractionLog, Swipe, UserTasteProfile

        fb_url = reverse("solo-quick-pick-feedback")

        # Unauthenticated request returns 200 noop cleanly without triggering 401 auth errors
        anon_res = self.client.post(
            fb_url, {"movie_id": self.m_anim_comedy.id, "action": "shortlist"}, format="json"
        )
        self.assertEqual(anon_res.status_code, status.HTTP_200_OK)
        self.assertFalse(anon_res.data["recorded"])

        self.client.force_authenticate(user=self.user)

        # 1. Contextual pass updates weights gently (-0.4) WITHOUT creating a permanent Swipe.DISLIKE
        pass_res = self.client.post(
            fb_url,
            {
                "movie_id": self.m_live_thriller.id,
                "action": "pass",
                "client_event_id": "evt-pass-1",
                "mood": "thrilled_pumped",
            },
            format="json",
        )
        self.assertEqual(pass_res.status_code, status.HTTP_200_OK)
        self.assertTrue(pass_res.data["recorded"])
        self.assertFalse(Swipe.objects.filter(user=self.user, movie=self.m_live_thriller).exists())
        tp = UserTasteProfile.objects.get(user=self.user)
        self.assertAlmostEqual(tp.learned_weights["genres"]["Thriller"], -0.4, places=3)

        # Retry with same client_event_id is idempotent (no double-count)
        pass_retry = self.client.post(
            fb_url,
            {"movie_id": self.m_live_thriller.id, "action": "pass", "client_event_id": "evt-pass-1"},
            format="json",
        )
        self.assertTrue(pass_retry.data["idempotent"])
        tp.refresh_from_db()
        self.assertAlmostEqual(tp.learned_weights["genres"]["Thriller"], -0.4, places=3)

        # Passed title still remains eligible for future Solo Quick-Pick decks (not permanently excluded)
        deck_res = self.client.get(self.url, {"genres": "Thriller"})
        self.assertIn(self.m_live_thriller.id, [m["id"] for m in deck_res.data["movies"]])

        # 2. Undo cancels contextual pass cleanly back to 0.0
        undo_res = self.client.post(
            fb_url,
            {"movie_id": self.m_live_thriller.id, "action": "undo", "undone_action": "pass"},
            format="json",
        )
        self.assertTrue(undo_res.data["recorded"])
        tp.refresh_from_db()
        self.assertAlmostEqual(tp.learned_weights["genres"]["Thriller"], 0.0, places=3)

        # 3. Shortlist (+1.0) and Watch Tonight (+2.5) accumulate strong positive signal
        self.client.post(
            fb_url, {"movie_id": self.m_anim_comedy.id, "action": "shortlist"}, format="json"
        )
        self.client.post(
            fb_url, {"movie_id": self.m_anim_comedy.id, "action": "watch_tonight"}, format="json"
        )
        tp.refresh_from_db()
        self.assertAlmostEqual(tp.learned_weights["genres"]["Animation"], 3.5, places=3)
        self.assertAlmostEqual(tp.learned_weights["genres"]["Comedy"], 3.5, places=3)
        self.assertEqual(
            InteractionLog.objects.filter(user=self.user, processing_status="pending").count(), 0
        )

    def test_solo_quick_pick_records_user_exposure_and_relaxation_excludes_swiped(self):
        """
        1. Serving a Solo Quick-Pick deck to an authenticated user persists UserMovieExposure
           with cooldown deduplication on immediate repeat requests.
        2. Pool-shortage relaxation counts exclude already-swiped/matched movies so counts
           accurately reflect newly discoverable titles.
        """
        from datetime import date
        from core.models import Genre, Movie, Session, Swipe, UserMovieExposure

        self.client.force_authenticate(user=self.user)

        # 1. Exposure recording + immediate repeat cooldown deduplication
        res1 = self.client.get(self.url, {"genres": "Thriller"})
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        served_ids = [m["id"] for m in res1.data["movies"]]
        baseline_thriller_count = len(served_ids)
        self.assertIn(self.m_live_thriller.id, served_ids)

        exp = UserMovieExposure.objects.get(user=self.user, movie=self.m_live_thriller)
        self.assertEqual(exp.exposed_count, 1)

        res2 = self.client.get(self.url, {"genres": "Thriller"})
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        exp.refresh_from_db()
        self.assertEqual(exp.exposed_count, 1)

        # 2. Relaxation estimated_count excludes already-swiped movies
        g_thriller = Genre.objects.get(name="Thriller")
        swiped_thriller = Movie.objects.create(
            tmdb_id=998877,
            title="Already Swiped Thriller",
            rating=8.2,
            vote_count=1500,
            release_date=date(2020, 1, 1),
            original_language="en",
            display_ready=True,
            recommendable=True,
            provenance="tmdb_catalogue",
            credits_summary={"runtime": 115},
            tmdb_genre_ids=[g_thriller.tmdb_id],
        )
        swiped_thriller.genres.add(g_thriller)
        sess = Session.objects.create(code="RELAX1", host=self.user)
        Swipe.objects.create(session=sess, user=self.user, movie=swiped_thriller, reaction=Swipe.DISLIKE)

        # Require <= 60m so deck is smaller than limit and offers removing max_runtime
        short_res = self.client.get(self.url, {"genres": "Thriller", "max_runtime": 60})
        self.assertEqual(short_res.status_code, status.HTTP_200_OK)
        relax_opts = short_res.data["pool_info"]["relaxation_options"]
        rt_opt = next((opt for opt in relax_opts if opt["filter"] == "max_runtime"), None)
        self.assertIsNotNone(rt_opt)
        # swiped_thriller must be excluded from estimated_count (matches unswiped baseline count)
        self.assertEqual(rt_opt["estimated_count"], baseline_thriller_count)

        # Verify _count_eligible-backed relaxation (removing era filter) also excludes swiped_thriller
        era_res = self.client.get(self.url, {"genres": "Thriller", "era": "classic"})
        self.assertEqual(era_res.status_code, status.HTTP_200_OK)
        era_opts = era_res.data["pool_info"]["relaxation_options"]
        era_opt = next((opt for opt in era_opts if opt["filter"] == "era"), None)
        self.assertIsNotNone(era_opt)
        self.assertEqual(era_opt["estimated_count"], baseline_thriller_count)

    def test_genre_match_any_returns_union_and_honors_explicit_genres_with_mood(self):
        res_any = self.client.get(
            self.url,
            {
                "mood": "laughing_light",
                "intensity": "light",
                "genres": "Comedy,Thriller",
                "genre_match": "any",
            },
        )
        self.assertEqual(res_any.status_code, status.HTTP_200_OK)
        ids = {m["id"] for m in res_any.data["movies"]}
        # Both Comedy and Thriller movies should be returned under genre_match=any even with mood=laughing_light
        self.assertIn(self.m_anim_comedy.id, ids)
        self.assertIn(self.m_live_thriller.id, ids)
        self.assertNotIn(self.m_live_horror.id, ids)
