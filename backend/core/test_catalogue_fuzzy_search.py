from datetime import date
import unittest
from unittest.mock import patch

from django.db import connection
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from core.models import Genre, Movie, MovieStreamingAvailability, StreamingProvider
from core.services.catalogue_search import (
    MAX_FUZZY_CANDIDATES,
    damerau_levenshtein_distance,
    normalize_search_text,
)


class CatalogueFuzzySearchTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.g_scifi = Genre.objects.create(name="Science Fiction", tmdb_id=878, industry="hollywood")
        self.g_action = Genre.objects.create(name="Action", tmdb_id=28, industry="hollywood")
        self.g_drama = Genre.objects.create(name="Drama", tmdb_id=18, industry="hollywood")
        self.g_history = Genre.objects.create(name="History", tmdb_id=36, industry="hollywood")

        self.netflix = StreamingProvider.objects.create(
            name="Netflix",
            country_code="IN",
            is_active=True,
        )

        def make_movie(**kwargs):
            defaults = {
                "poster_path": "/valid_poster.jpg",
                "provenance": "tmdb_catalogue",
                "display_ready": True,
                "recommendable": True,
                "vote_count": 5000,
            }
            defaults.update(kwargs)
            return Movie.objects.create(**defaults)

        self.m_inception = make_movie(
            tmdb_id=27205,
            title="Inception",
            overview="A skilled thief leads dream sharing extraction missions inside the subconscious.",
            rating=8.8,
            vote_count=35000,
            original_language="en",
            release_date=date(2010, 7, 16),
            credits_summary={"runtime": 148},
        )
        self.m_inception.genres.add(self.g_scifi, self.g_action)
        MovieStreamingAvailability.objects.create(
            movie=self.m_inception,
            provider=self.netflix,
            monetization_type="flatrate",
        )

        self.m_interstellar = make_movie(
            tmdb_id=157336,
            title="Interstellar",
            overview="Explorers travel through a wormhole to ensure humanity's survival.",
            rating=8.6,
            vote_count=32000,
            original_language="en",
            release_date=date(2014, 11, 7),
            credits_summary={"runtime": 169},
        )
        self.m_interstellar.genres.add(self.g_scifi, self.g_drama)

        self.m_schindler = make_movie(
            tmdb_id=424,
            title="Schindler\u2019s List",
            overview="Oskar Schindler works to save Jewish factory workers during WWII.",
            rating=9.0,
            vote_count=16000,
            original_language="en",
            release_date=date(1993, 12, 15),
            credits_summary={"runtime": 195},
        )
        self.m_schindler.genres.add(self.g_drama, self.g_history)

        self.m_spiderman = make_movie(
            tmdb_id=634649,
            title="Spider-Man: No Way Home",
            overview="Peter Parker seeks help from Doctor Strange when his identity is revealed.",
            rating=8.2,
            vote_count=19000,
            original_language="en",
            release_date=date(2021, 12, 17),
            credits_summary={"runtime": 148},
        )
        self.m_spiderman.genres.add(self.g_action, self.g_scifi)

        self.m_dune = make_movie(
            tmdb_id=438631,
            title="Dune",
            overview="Paul Atreides leads nomadic tribes across desert sands of Arrakis.",
            rating=8.0,
            vote_count=14000,
            original_language="en",
            release_date=date(2021, 10, 22),
            credits_summary={"runtime": 155},
        )
        self.m_dune.genres.add(self.g_scifi, self.g_drama)

        self.m_shawshank = make_movie(
            tmdb_id=278,
            title="The Shawshank Redemption",
            overview="Framed in the 1940s for double murder, Andy Dufresne endures prison life.",
            rating=9.3,
            vote_count=26000,
            original_language="en",
            release_date=date(1994, 9, 23),
        )
        self.m_shawshank.genres.add(self.g_drama)

        self.m_amelie = make_movie(
            tmdb_id=194,
            title="Am\u00e9lie",
            overview="An imaginative waitress quietly improves the lives of neighbors in Paris.",
            rating=8.3,
            vote_count=11000,
            original_language="fr",
            release_date=date(2001, 4, 25),
        )
        self.m_amelie.genres.add(self.g_drama)

        self.m_dark_knight = make_movie(
            tmdb_id=155,
            title="The Dark Knight",
            overview="Batman raises the stakes against the Joker in Gotham City.",
            rating=9.0,
            vote_count=31000,
            original_language="en",
            release_date=date(2008, 7, 18),
        )
        self.m_dark_knight.genres.add(self.g_action, self.g_drama)

        self.m_rrr = make_movie(
            tmdb_id=579974,
            title="RRR",
            overview="A fictitious tale of two legendary revolutionaries in colonial India.",
            rating=7.9,
            vote_count=4000,
            original_language="te",
            release_date=date(2022, 3, 24),
        )
        self.m_rrr.genres.add(self.g_action, self.g_drama)

        # Movie whose overview mentions 'dream sharing' + 'Inception-like' for priority tests
        self.m_overview_only = make_movie(
            tmdb_id=999001,
            title="Subconscious Heist",
            overview="Inspired by Inception, this thriller explores shared lucidity and dreams.",
            rating=9.5,  # Higher rating than Inception to verify Tier 0/2 beats Tier 3 rating!
            vote_count=40000,
            original_language="en",
            release_date=date(2018, 5, 1),
        )
        self.m_overview_only.genres.add(self.g_action)

        # Synthetic fixture that must NEVER appear in catalogue or discover fallback
        make_movie(
            tmdb_id=999999,
            title="Inception Synthetic Fixture",
            provenance="synthetic_fixture",
        )

    def _get_both_endpoints(self, query_string):
        cat_res = self.client.get(f"/api/catalogue/?{query_string}")
        self.assertEqual(cat_res.status_code, 200)
        with override_settings(TMDB_API_KEY=""):
            disc_res = self.client.get(f"/api/discover/?{query_string}")
        self.assertEqual(disc_res.status_code, 200)
        self.assertEqual(disc_res.data.get("source"), "fallback")
        return cat_res.data, disc_res.data

    def test_normalization_helpers(self):
        self.assertEqual(normalize_search_text("  Schindler\u2019s   List! "), "schindlers list")
        self.assertEqual(normalize_search_text("Spider-Man: No Way Home"), "spider man no way home")
        self.assertEqual(normalize_search_text("Am\u00e9lie"), "amelie")
        self.assertEqual(damerau_levenshtein_distance("incpetion", "inception"), 1)

    def test_exact_title_and_case_punctuation_apostrophe_normalization_both_paths(self):
        # Exact title
        cat, disc = self._get_both_endpoints("search=Inception")
        self.assertEqual(cat["results"][0]["title"], "Inception")
        self.assertEqual(disc["movies"][0]["title"], "Inception")

        # Curly apostrophe + omitted apostrophe + messy whitespace + punctuation
        for q in ["schindlers list", "  SCHINDLER'S   list! ", "schindler’s list"]:
            cat, disc = self._get_both_endpoints(f"search={q}")
            self.assertEqual(cat["results"][0]["title"], "Schindler\u2019s List")
            self.assertEqual(disc["movies"][0]["title"], "Schindler\u2019s List")

        # Hyphen / colon removed + diacritics stripped
        cat_sm, disc_sm = self._get_both_endpoints("search=spider man no way home")
        self.assertEqual(cat_sm["results"][0]["title"], "Spider-Man: No Way Home")
        self.assertEqual(disc_sm["movies"][0]["title"], "Spider-Man: No Way Home")

        cat_am, disc_am = self._get_both_endpoints("search=Amelie")
        self.assertEqual(cat_am["results"][0]["title"], "Am\u00e9lie")
        self.assertEqual(disc_am["movies"][0]["title"], "Am\u00e9lie")

    def test_minor_spelling_errors_match_reliably_in_both_paths(self):
        cases = [
            ("Incpetion", "Inception"),
            ("Interstelar", "Interstellar"),
            ("Duen", "Dune"),
            ("shwashank", "The Shawshank Redemption"),
            ("dark knigh", "The Dark Knight"),
            ("spiderman no way hom", "Spider-Man: No Way Home"),
        ]
        for query, expected_title in cases:
            cat, disc = self._get_both_endpoints(f"search={query}")
            cat_titles = [m["title"] for m in cat["results"]]
            disc_titles = [m["title"] for m in disc["movies"]]
            self.assertIn(expected_title, cat_titles, f"Catalogue failed typo query '{query}'")
            self.assertIn(expected_title, disc_titles, f"Discover fallback failed typo query '{query}'")
            self.assertNotIn("Inception Synthetic Fixture", cat_titles)
            self.assertNotIn("Inception Synthetic Fixture", disc_titles)

    def test_ranking_priority_exact_before_substring_before_fuzzy_before_overview(self):
        # Also create a substring match "Inception: Making Of" to test all 4 tiers simultaneously!
        Movie.objects.create(
            tmdb_id=999002,
            title="Inception: The Story",
            overview="Behind the scenes documentary.",
            poster_path="/p.jpg",
            provenance="tmdb_catalogue",
            display_ready=True,
            rating=6.0,
            vote_count=100,
        )
        # Query "Inception":
        # Tier 0: Inception (8.8) -> Tier 1: Inception: The Story (6.0) -> Tier 3: Subconscious Heist (9.5, overview)
        cat, disc = self._get_both_endpoints("search=Inception")
        self.assertEqual(
            [m["title"] for m in cat["results"]],
            ["Inception", "Inception: The Story", "Subconscious Heist"],
        )
        self.assertEqual(
            [m["title"] for m in disc["movies"]],
            ["Inception", "Inception: The Story", "Subconscious Heist"],
        )

        # Fuzzy query "Incpetion": Tier 2 fuzzy title matches beat Tier 3 overview match if present
        # Even with Subconscious Heist rated 9.5 > Inception rated 8.8, fuzzy Inception comes first if overview hits
        cat_f, disc_f = self._get_both_endpoints("search=Incpetion")
        self.assertEqual(cat_f["results"][0]["title"], "Inception")
        self.assertEqual(disc_f["movies"][0]["title"], "Inception")

    def test_overview_searches(self):
        cat, disc = self._get_both_endpoints("search=wormhole")
        self.assertEqual([m["title"] for m in cat["results"]], ["Interstellar"])
        self.assertEqual([m["title"] for m in disc["movies"]], ["Interstellar"])

        # Multi-word non-contiguous overview phrase
        cat_m, disc_m = self._get_both_endpoints("search=thief subconscious")
        self.assertEqual([m["title"] for m in cat_m["results"]], ["Inception"])
        self.assertEqual([m["title"] for m in disc_m["movies"]], ["Inception"])

    def test_short_ambiguous_and_no_result_queries_stay_strict(self):
        # Single letter 'a' must NOT return all titles with 'a' in overview
        cat_a, disc_a = self._get_both_endpoints("search=a")
        self.assertEqual([m["title"] for m in cat_a["results"]], ["Am\u00e9lie"])
        self.assertEqual([m["title"] for m in disc_a["movies"]], ["Am\u00e9lie"])

        # Ambiguous 2-3 char non-matching strings must not fuzzy-match
        for noisy in ["ab", "xyz", "zzz", "qwerty", "!!!"]:
            cat_n, disc_n = self._get_both_endpoints(f"search={noisy}")
            self.assertEqual(cat_n["results"], [], f"Expected 0 catalogue matches for '{noisy}'")
            self.assertEqual(disc_n["movies"], [], f"Expected 0 discover matches for '{noisy}'")
            self.assertEqual(cat_n["count"], 0)
            self.assertFalse(cat_n["has_more"])
            self.assertEqual(disc_n["total_results"], 0)
            self.assertFalse(disc_n["has_more"])

        # Multi-word query where one token is bogus must NOT fuzzy-match "Dark Knight"
        cat_mix, _ = self._get_both_endpoints("search=dark pizza")
        self.assertEqual(cat_mix["results"], [])

    def test_existing_filters_combined_with_fuzzy_search(self):
        # Genre + Language + Era + Min Rating + Provider + Typo query
        cat_ok, disc_ok = self._get_both_endpoints(
            "search=Incpetion&genre=Science Fiction&language=en&era=2010s&min_rating=8.5&watch_provider_id=8"
        )
        self.assertEqual([m["title"] for m in cat_ok["results"]], ["Inception"])
        self.assertEqual([m["title"] for m in disc_ok["movies"]], ["Inception"])
        self.assertEqual(cat_ok["results"][0]["runtime"], 148)

        # Wrong language excludes Inception
        cat_fr, disc_fr = self._get_both_endpoints("search=Incpetion&language=fr")
        self.assertEqual(cat_fr["results"], [])
        self.assertEqual(disc_fr["movies"], [])

        # Wrong era excludes Inception
        cat_90s, disc_90s = self._get_both_endpoints("search=Incpetion&era=90s")
        self.assertEqual(cat_90s["results"], [])
        self.assertEqual(disc_90s["movies"], [])

        # Min rating too high excludes Dune
        cat_rate, disc_rate = self._get_both_endpoints("search=Duen&min_rating=8.5")
        self.assertEqual(cat_rate["results"], [])
        self.assertEqual(disc_rate["movies"], [])

    def test_pagination_and_no_duplicates_across_pages(self):
        # Create 22 sci-fi movies matching 'Starship' in title or overview, plus typo/exact overlap
        for idx in range(1, 23):
            m = Movie.objects.create(
                tmdb_id=880000 + idx,
                title=f"Starship Odyssey {idx}" if idx % 2 == 0 else f"Galaxy Tale {idx}",
                overview="A voyage aboard a starship fleet across galaxies.",
                poster_path=f"/star_{idx}.jpg",
                provenance="tmdb_catalogue",
                display_ready=True,
                rating=7.0 + (idx % 3),
                vote_count=1000 + idx,
                original_language="en",
            )
            m.genres.add(self.g_scifi, self.g_action)

        # /api/catalogue/ page_size pagination
        p1 = self.client.get("/api/catalogue/?search=Starship&page=1&page_size=10").json()
        p2 = self.client.get("/api/catalogue/?search=Starship&page=2&page_size=10").json()
        p3 = self.client.get("/api/catalogue/?search=Starship&page=3&page_size=10").json()

        self.assertEqual(p1["count"], 22)
        self.assertEqual(p1["total_pages"], 3)
        self.assertTrue(p1["has_more"])
        self.assertTrue(p2["has_more"])
        self.assertFalse(p3["has_more"])

        all_cat_ids = [m["id"] for page in (p1, p2, p3) for m in page["results"]]
        self.assertEqual(len(all_cat_ids), 22)
        self.assertEqual(len(set(all_cat_ids)), 22)  # zero duplicates!

        # Every page-1 result matches title before overview matches appear
        self.assertTrue(all("Starship" in m["title"] for m in p1["results"]))

        # /api/discover/ fallback pagination (page_size=20)
        with override_settings(TMDB_API_KEY=""):
            d1 = self.client.get("/api/discover/?search=Starship&page=1").json()
            d2 = self.client.get("/api/discover/?search=Starship&page=2").json()
        self.assertEqual(d1["total_results"], 22)
        self.assertTrue(d1["has_more"])
        self.assertFalse(d2["has_more"])
        all_disc_ids = [m["id"] for m in d1["movies"]] + [m["id"] for m in d2["movies"]]
        self.assertEqual(len(all_disc_ids), 22)
        self.assertEqual(len(set(all_disc_ids)), 22)

    @override_settings(TMDB_API_KEY="configured_test_key")
    def test_tmdb_remains_primary_search_when_available(self):
        mock_payload = {
            "results": [
                {
                    "id": 99999,
                    "title": "TMDB Upstream Hit",
                    "overview": "Returned by TMDB",
                    "poster_path": "/tmdb.jpg",
                    "release_date": "2024-01-01",
                    "vote_average": 7.5,
                    "vote_count": 500,
                    "genre_ids": [28],
                    "original_language": "en",
                }
            ],
            "total_pages": 1,
            "total_results": 1,
        }
        with patch("core.services.tmdb.search_movies", return_value=(mock_payload, "tmdb")) as mock_search:
            res = self.client.get("/api/discover/?search=Incpetion")
        self.assertEqual(res.status_code, 200)
        mock_search.assert_called_once_with(query="Incpetion", page=1)
        self.assertEqual(res.data["source"], "tmdb")
        self.assertEqual(res.data["movies"][0]["title"], "TMDB Upstream Hit")

    def test_bounded_candidate_retrieval_caps_fuzzy_scan_size(self):
        # Seed > MAX_FUZZY_CANDIDATES titles matching anchor 'inc'
        bulk = [
            Movie(
                tmdb_id=770000 + i,
                title=f"Incident {i}",
                poster_path="/p.jpg",
                provenance="tmdb_catalogue",
                display_ready=True,
                rating=5.0,
                vote_count=10,
            )
            for i in range(MAX_FUZZY_CANDIDATES + 40)
        ]
        Movie.objects.bulk_create(bulk)

        from core.services.catalogue_search import _fetch_bounded_title_candidates

        rows = _fetch_bounded_title_candidates(
            Movie.objects.all(),
            "Incpetion",
            "incpetion",
            "incpetion",
            exclude_ids=[],
        )
        self.assertLessEqual(len(rows), MAX_FUZZY_CANDIDATES)

    @unittest.skipUnless(connection.vendor == "postgresql", "PostgreSQL pg_trgm verification only")
    def test_postgres_pg_trgm_path_executes_when_enabled(self):
        with connection.cursor() as cursor:
            cursor.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")

        from core.services.catalogue_search import _fetch_bounded_title_candidates, _has_pg_trgm

        self.assertTrue(_has_pg_trgm())
        rows = _fetch_bounded_title_candidates(
            Movie.objects.all(),
            "Incpetion",
            "incpetion",
            "incpetion",
            exclude_ids=[],
        )
        titles = [title for _, title in rows]
        self.assertIn("Inception", titles)

        cat, disc = self._get_both_endpoints("search=Incpetion")
        self.assertEqual(cat["results"][0]["title"], "Inception")
        self.assertEqual(disc["movies"][0]["title"], "Inception")

    def test_reported_real_world_typo_queries_both_endpoints(self):
        Movie.objects.create(
            tmdb_id=1726,
            title="Iron Man",
            poster_path="/ironman1.jpg",
            provenance="tmdb_catalogue",
            display_ready=True,
            rating=7.6,
            vote_count=25000,
            original_language="en",
        )
        Movie.objects.create(
            tmdb_id=10138,
            title="Iron Man 2",
            poster_path="/ironman2.jpg",
            provenance="tmdb_catalogue",
            display_ready=True,
            rating=6.8,
            vote_count=20000,
            original_language="en",
        )
        Movie.objects.create(
            tmdb_id=24428,
            title="The Avengers",
            poster_path="/avengers.jpg",
            provenance="tmdb_catalogue",
            display_ready=True,
            rating=7.7,
            vote_count=30000,
            original_language="en",
        )
        Movie.objects.create(
            tmdb_id=1368337,
            title="The Odyssey",
            poster_path="/odyssey.jpg",
            provenance="tmdb_catalogue",
            display_ready=True,
            rating=7.9,
            vote_count=400,
            original_language="en",
        )
        Movie.objects.create(
            tmdb_id=841628,
            title="Drishyam: The Conclusion",
            poster_path="/drishyam.jpg",
            provenance="tmdb_catalogue",
            display_ready=True,
            rating=8.2,
            vote_count=500,
            original_language="ml",
        )
        Movie.objects.create(
            tmdb_id=1261144,
            title="Bhooth Bangla",
            poster_path="/bhooth_bangla.jpg",
            provenance="tmdb_catalogue",
            display_ready=True,
            rating=7.0,
            vote_count=200,
            original_language="hi",
        )

        expected = {
            "irn man": {"Iron Man", "Iron Man 2"},
            "avngers": {"The Avengers"},
            "odysey": {"The Odyssey"},
            "drisyam": {"Drishyam: The Conclusion"},
            "Bhoot Bangla": {"Bhooth Bangla"},
        }
        for query, expected_titles in expected.items():
            cat, disc = self._get_both_endpoints(f"search={query}")
            cat_titles = {m["title"] for m in cat["results"]}
            disc_titles = {m["title"] for m in disc["movies"]}
            self.assertTrue(
                expected_titles.issubset(cat_titles),
                f"/api/catalogue/ missed {expected_titles} for '{query}', got {cat_titles}",
            )
            self.assertTrue(
                expected_titles.issubset(disc_titles),
                f"/api/discover/ missed {expected_titles} for '{query}', got {disc_titles}",
            )

    def test_credits_summary_cast_search_and_no_json_key_false_positives(self):
        Movie.objects.create(
            tmdb_id=2109,
            title="Rush Hour",
            poster_path="/rush_hour.jpg",
            provenance="tmdb_catalogue",
            display_ready=True,
            rating=7.0,
            vote_count=4800,
            original_language="en",
            credits_summary={
                "runtime": 98,
                "cast": [{"name": "Jackie Chan"}, {"name": "Chris Tucker"}],
                "directors": [{"name": "Brett Ratner"}],
            },
        )
        Movie.objects.create(
            tmdb_id=2110,
            title="Jackie Chan Story",
            poster_path="/jc_story.jpg",
            provenance="tmdb_catalogue",
            display_ready=True,
            rating=6.5,
            vote_count=200,
            original_language="en",
        )

        # Title match outranks Tier-3 credits match; Rush Hour still found via credits
        cat, disc = self._get_both_endpoints("search=jacky chan")
        cat_titles = [m["title"] for m in cat["results"]]
        disc_titles = [m["title"] for m in disc["movies"]]
        self.assertEqual(cat_titles[0], "Jackie Chan Story")
        self.assertIn("Rush Hour", cat_titles)
        self.assertEqual(disc_titles[0], "Jackie Chan Story")
        self.assertIn("Rush Hour", disc_titles)

        # Searching JSON field keys must NOT match unrelated rows
        cat_key, disc_key = self._get_both_endpoints("search=directors")
        self.assertEqual(cat_key["results"], [])
        self.assertEqual(disc_key["movies"], [])

    @override_settings(TMDB_API_KEY="configured_test_key")
    def test_discover_zero_result_falls_back_to_local_then_person_search(self):
        Movie.objects.create(
            tmdb_id=1726,
            title="Iron Man",
            poster_path="/ironman1.jpg",
            provenance="tmdb_catalogue",
            display_ready=True,
            rating=7.6,
            vote_count=25000,
            original_language="en",
        )
        empty_tmdb = {"results": [], "total_pages": 1, "total_results": 0}
        with patch("core.services.tmdb.search_movies", return_value=(empty_tmdb, "tmdb")):
            res_local = self.client.get("/api/discover/?search=irn man")
        self.assertEqual(res_local.status_code, 200)
        self.assertEqual(res_local.data["source"], "fallback")
        self.assertEqual([m["title"] for m in res_local.data["movies"]], ["Iron Man"])

        person_payload = {
            "results": [
                {
                    "id": 2109,
                    "title": "Rush Hour",
                    "overview": "Buddy cop martial arts action comedy.",
                    "poster_path": "/rush_hour.jpg",
                    "release_date": "1998-09-18",
                    "vote_average": 7.0,
                    "vote_count": 4800,
                    "genre_ids": [28],
                    "original_language": "en",
                }
            ],
            "page": 1,
            "total_pages": 1,
            "total_results": 1,
        }
        with patch("core.services.tmdb.search_movies", return_value=(empty_tmdb, "tmdb")), patch(
            "core.services.tmdb.search_person_movies", return_value=(person_payload, "tmdb_person")
        ) as mock_person:
            res_person = self.client.get("/api/discover/?search=jacky chan")
        self.assertEqual(res_person.status_code, 200)
        mock_person.assert_called_once_with(query="jacky chan", page=1)
        self.assertEqual(res_person.data["source"], "tmdb_person")
        self.assertEqual([m["title"] for m in res_person.data["movies"]], ["Rush Hour"])

    @override_settings(TMDB_API_KEY="configured_test_key")
    def test_search_person_movies_phonetic_variant_resolves_obscure_hit(self):
        from core.services.tmdb import search_person_movies

        responses = []

        class _MockResponse:
            def __init__(self, payload):
                self._payload = payload

            def raise_for_status(self):
                return None

            def json(self):
                return self._payload

        def fake_get(url, params=None, headers=None, timeout=None):
            responses.append((url, (params or {}).get("query")))
            if url.endswith("/search/person"):
                q = (params or {}).get("query")
                if q == "jacky chan":
                    return _MockResponse({"results": [{"id": 999, "name": "Jacky Chan", "popularity": 0.01, "known_for": []}]})
                if q == "jackie chan":
                    return _MockResponse({
                        "results": [
                            {
                                "id": 18897,
                                "name": "Jackie Chan",
                                "popularity": 9.6,
                                "known_for_department": "Acting",
                                "known_for": [{"id": 2109, "title": "Rush Hour"}],
                            }
                        ]
                    })
            if url.endswith("/person/18897/movie_credits"):
                return _MockResponse({
                    "cast": [
                        {
                            "id": 2109,
                            "title": "Rush Hour",
                            "poster_path": "/rush.jpg",
                            "popularity": 45.0,
                            "vote_count": 4800,
                            "vote_average": 7.0,
                            "adult": False,
                        }
                    ],
                    "crew": [],
                })
            return _MockResponse({"results": []})

        with patch("core.services.tmdb._get_session") as mock_session, patch(
            "core.services.tmdb.fetch_cached_tmdb", side_effect=lambda key, fn, ttl: (fn(), "tmdb")
        ):
            mock_session.return_value.get.side_effect = fake_get
            data, source = search_person_movies("jacky chan", page=1)

        self.assertEqual(source, "tmdb_person")
        self.assertEqual(data["matched_person"]["name"], "Jackie Chan")
        self.assertEqual([m["title"] for m in data["results"]], ["Rush Hour"])
