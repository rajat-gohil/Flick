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
        scifi = Genre.objects.create(name="Science Fiction", tmdb_id=878)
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

        # User has interaction history -> meta_only reports has_taste_history=True
        InteractionLog.objects.create(
            user=self.user,
            movie=self.m_live_thriller,
            event_type="swipe_like",
        )
        self.client.force_authenticate(user=self.user)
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
