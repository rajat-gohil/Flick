from datetime import date

from django.core.management import call_command
from django.test import TestCase

from core.models import Genre, Movie, MovieKeyword
from core.services.catalogue_eligibility import recalculate_movie_eligibility
from core.services.content_safety import (
    filter_tmdb_results,
    is_explicit_adult_content,
)


class ContentSafetyFilterTests(TestCase):
    def test_blocks_adult_flag_keywords_and_explicit_text(self):
        self.assertTrue(is_explicit_adult_content(title="Normal Title", adult=True))
        self.assertTrue(is_explicit_adult_content(title="Untitled", keywords=["softcore"]))
        self.assertTrue(is_explicit_adult_content(title="Late Night", keywords=["Pink Film"]))
        self.assertTrue(is_explicit_adult_content(title="Hentai Collection"))
        self.assertTrue(
            is_explicit_adult_content(
                title="Midnight",
                overview="A behind-the-scenes look at an adult film studio.",
            )
        )

    def test_preserves_horror_gore_and_mainstream_titles(self):
        self.assertFalse(
            is_explicit_adult_content(
                title="Hostel",
                overview="Three backpackers head to a Slovak city that promises to meet their hedonistic expectations, with violent torture.",
                adult=False,
                keywords=["torture", "gore", "slasher", "violence"],
            )
        )
        self.assertFalse(
            is_explicit_adult_content(
                title="Wrong Turn",
                overview="Chris crashes into a car in the woods of West Virginia where cannibals hunt them.",
                adult=False,
                keywords=["cannibal", "gore", "survival horror"],
            )
        )
        self.assertFalse(
            is_explicit_adult_content(
                title="xXx",
                overview="Xander Cage is an extreme sports athlete recruited by the NSA.",
                adult=False,
            )
        )
        self.assertFalse(
            is_explicit_adult_content(
                title="Wanted",
                overview="Radhe is a hardcore gangster.",
                adult=False,
            )
        )

    def test_filter_tmdb_results_removes_only_explicit_entries(self):
        payload = {
            "page": 1,
            "results": [
                {"id": 1, "title": "Hostel", "adult": False, "overview": "Horror gore film."},
                {"id": 2, "title": "Wrong Turn", "adult": False, "overview": "Woods horror."},
                {"id": 3, "title": "Secret XXX", "adult": True, "overview": "Explicit."},
                {"id": 4, "title": "Softcore Nights", "adult": False, "overview": "A softcore drama."},
            ],
            "total_results": 4,
        }
        filtered = filter_tmdb_results(payload)
        self.assertEqual([r["title"] for r in filtered["results"]], ["Hostel", "Wrong Turn"])

    def test_recalculate_eligibility_and_sanitize_command(self):
        horror = Genre.objects.create(tmdb_id=27, name="Horror")
        drama = Genre.objects.create(tmdb_id=18, name="Drama")
        softcore_kw = MovieKeyword.objects.create(tmdb_id=90001, name="softcore")

        hostel = Movie.objects.create(
            tmdb_id=1690,
            title="Hostel",
            poster_path="/hostel.jpg",
            overview="Backpackers face gruesome torture in Slovakia.",
            release_date=date(2005, 1, 6),
            original_language="en",
            provenance="tmdb_catalogue",
            display_ready=True,
            recommendable=True,
        )
        hostel.genres.add(horror)
        recalculate_movie_eligibility(hostel, commit=True)
        hostel.refresh_from_db()
        self.assertTrue(hostel.display_ready)
        self.assertTrue(hostel.recommendable)

        explicit = Movie.objects.create(
            tmdb_id=999001,
            title="Late Night Studio",
            poster_path="/explicit.jpg",
            overview="A softcore adult film feature.",
            release_date=date(2021, 5, 1),
            original_language="en",
            provenance="tmdb_catalogue",
            display_ready=True,
            recommendable=True,
        )
        explicit.genres.add(drama)
        explicit.keywords.add(softcore_kw)

        call_command("sanitize_adult_catalog")
        hostel.refresh_from_db()
        explicit.refresh_from_db()
        self.assertTrue(hostel.display_ready)
        self.assertTrue(hostel.recommendable)
        self.assertFalse(explicit.display_ready)
        self.assertFalse(explicit.recommendable)
