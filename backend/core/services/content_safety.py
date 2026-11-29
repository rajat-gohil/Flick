"""
Explicit adult / pornographic content filtering for Flick.

Targets sexually explicit, pornographic, softcore, hentai, and pink-film
entries while preserving mainstream R-rated horror, gore, thriller, and
action titles (e.g. Hostel, Wrong Turn, Saw, xXx, Wanted).
"""

from __future__ import annotations

import re
from typing import Iterable, Optional

EXPLICIT_ADULT_KEYWORDS: frozenset[str] = frozenset({
    "pornography",
    "porn",
    "porno",
    "pornographic",
    "porn star",
    "porn actor",
    "porn actress",
    "porn video",
    "softcore",
    "hardcore porn",
    "pink film",
    "roman porno",
    "adult film",
    "adult movie",
    "adult video",
    "sexploitation",
    "hentai",
    "ecchi",
    "eroge",
    "av idol",
    "camgirl",
    "onlyfans",
    "brazzers",
    "bangbros",
    "playboy",
    "penthouse",
})

EXPLICIT_TITLE_RE = re.compile(
    r"\b(porn|pornograph\w*|porno|hentai|ecchi|brazzers|onlyfans|bangbros|"
    r"playboy|penthouse|vivamax|pink film|sexploitation)\b",
    re.IGNORECASE,
)

EXPLICIT_OVERVIEW_RE = re.compile(
    r"\b(porn|pornograph\w*|porno|hentai|softcore|hardcore sex|explicit sex|"
    r"adult film|adult movie|adult video|pink film|roman porno|sexploitation|"
    r"sex tape|camgirl|onlyfans|brazzers|bangbros)\b",
    re.IGNORECASE,
)


def is_explicit_adult_content(
    *,
    title: Optional[str] = None,
    overview: Optional[str] = None,
    adult: Optional[bool] = None,
    keywords: Optional[Iterable[str]] = None,
) -> bool:
    """Return True if metadata indicates pornographic or sexually explicit adult content."""
    if adult is True:
        return True

    if keywords:
        for kw in keywords:
            if isinstance(kw, str) and kw.strip().lower() in EXPLICIT_ADULT_KEYWORDS:
                return True

    if isinstance(title, str) and title.strip() and EXPLICIT_TITLE_RE.search(title):
        return True

    if isinstance(overview, str) and overview.strip() and EXPLICIT_OVERVIEW_RE.search(overview):
        return True

    return False


def is_explicit_tmdb_item(item: dict) -> bool:
    """Return True if a raw TMDB movie payload item should be excluded."""
    if not isinstance(item, dict):
        return False

    raw_keywords = []
    kw_container = item.get("keywords")
    if isinstance(kw_container, dict):
        for kw in kw_container.get("keywords") or []:
            if isinstance(kw, dict) and kw.get("name"):
                raw_keywords.append(kw["name"])
            elif isinstance(kw, str):
                raw_keywords.append(kw)
    elif isinstance(kw_container, list):
        for kw in kw_container:
            if isinstance(kw, dict) and kw.get("name"):
                raw_keywords.append(kw["name"])
            elif isinstance(kw, str):
                raw_keywords.append(kw)

    return is_explicit_adult_content(
        title=item.get("title") or item.get("original_title"),
        overview=item.get("overview"),
        adult=bool(item.get("adult")),
        keywords=raw_keywords,
    )


def filter_tmdb_results(payload: dict) -> dict:
    """Filter explicit adult items out of a TMDB paginated results payload."""
    if not isinstance(payload, dict):
        return payload
    results = payload.get("results")
    if not isinstance(results, list):
        return payload
    filtered = [item for item in results if not is_explicit_tmdb_item(item)]
    if len(filtered) == len(results):
        return payload
    return {**payload, "results": filtered}
