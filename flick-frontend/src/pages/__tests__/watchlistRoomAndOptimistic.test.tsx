import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import WatchlistPage from "../WatchlistPage";
import CreateSessionPage from "../CreateSessionPage";
import DiscoverPage from "../DiscoverPage";
import SoloQuickPickPage from "../SoloQuickPickPage";
import * as apiModule from "../../lib/api";

vi.mock("../../lib/api", async () => {
  const actual = await vi.importActual("../../lib/api");
  return {
    ...actual,
    apiRequest: vi.fn(),
  };
});

vi.mock("../../lib/analytics", () => ({
  trackEvent: vi.fn(),
  identifyUser: vi.fn(),
  resetAnalyticsIdentity: vi.fn(),
}));

const sampleWatchlist = [
  {
    id: 1,
    movie_id: 101,
    movie_title: "Before Sunrise",
    poster_url: "https://example.com/sunrise.jpg",
    rating: 8.1,
    release_year: 1995,
    runtime: 101,
    is_eligible: true,
    trailer_url: null,
    session_id: null,
    added_at: "2026-11-01T00:00:00Z",
    watched: false,
  },
  {
    id: 2,
    movie_id: 102,
    movie_title: "Run Lola Run",
    poster_url: "https://example.com/lola.jpg",
    rating: 7.7,
    release_year: 1998,
    runtime: 81,
    is_eligible: true,
    trailer_url: null,
    session_id: null,
    added_at: "2026-11-02T00:00:00Z",
    watched: false,
  },
  {
    id: 3,
    movie_id: 103,
    movie_title: "Mystery Runtime",
    poster_url: null,
    rating: 7.0,
    release_year: 2021,
    runtime: null,
    is_eligible: false,
    trailer_url: null,
    session_id: null,
    added_at: "2026-11-03T00:00:00Z",
    watched: false,
  },
  {
    id: 4,
    movie_id: 104,
    movie_title: "Already Watched Short",
    poster_url: null,
    rating: 7.9,
    release_year: 2019,
    runtime: 88,
    is_eligible: true,
    trailer_url: null,
    session_id: null,
    added_at: "2026-11-04T00:00:00Z",
    watched: true,
  },
];

describe("Watchlist Room Integration, Runtime Filter, Pagination & Optimistic Updates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem("auth_token", "test-token");
  });

  it("excludes unknown/null runtimes under 'Under 100 min' and disables Room launch when fewer than 2 eligible movies match", async () => {
    vi.mocked(apiModule.apiRequest).mockResolvedValueOnce({
      success: true,
      watchlist: sampleWatchlist,
      total_count: 4,
    });

    render(
      <MemoryRouter initialEntries={["/watchlist"]}>
        <Routes>
          <Route path="/watchlist" element={<WatchlistPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("Before Sunrise")).toBeInTheDocument();
    expect(screen.getByText("Mystery Runtime")).toBeInTheDocument();
    expect(screen.getByText("Unavailable in rooms")).toBeInTheDocument();

    // Initially 2 eligible unwatched movies (101, 102) and 1 unavailable (103) -> enabled
    const startRoomBtn = screen.getByRole("button", { name: /Start a Room with Watchlist/i });
    expect(startRoomBtn).not.toBeDisabled();
    expect(screen.getByText(/1 unavailable title will be skipped/i)).toBeInTheDocument();

    // Enable Under 100 min filter:
    // Only Run Lola Run (81 min, unwatched) and Already Watched Short (88 min, watched) match;
    // Before Sunrise (101 min) and Mystery Runtime (null runtime) must be excluded.
    fireEvent.click(screen.getByRole("button", { name: /Under 100 min/i }));

    await waitFor(() => {
      expect(screen.queryByText("Before Sunrise")).toBeNull();
      expect(screen.queryByText("Mystery Runtime")).toBeNull();
    });
    expect(screen.getByText("Run Lola Run")).toBeInTheDocument();
    expect(screen.getByText("Already Watched Short")).toBeInTheDocument();

    // Only 1 unwatched eligible movie under 100 min -> Start a Room with Watchlist must be disabled
    expect(startRoomBtn).toBeDisabled();
    expect(
      screen.getByText(/Need at least 2 available unwatched movies under 100 min to start a room/i)
    ).toBeInTheDocument();
  });

  it("navigates to manual CreateSessionPage setup with prioritized Watchlist IDs and preserves room filtering", async () => {
    vi.mocked(apiModule.apiRequest).mockImplementation((endpoint: string) => {
      if (endpoint.includes("/api/watchlist/")) {
        return Promise.resolve({
          success: true,
          watchlist: sampleWatchlist,
          total_count: 4,
        });
      }
      if (endpoint.includes("/api/genres/")) {
        return Promise.resolve({ genres: [{ id: 7, name: "Drama" }] });
      }
      return Promise.resolve({});
    });

    render(
      <MemoryRouter initialEntries={["/watchlist"]}>
        <Routes>
          <Route path="/watchlist" element={<WatchlistPage />} />
          <Route path="/session/create" element={<CreateSessionPage />} />
        </Routes>
      </MemoryRouter>
    );

    const startRoomBtn = await screen.findByRole("button", { name: /Start a Room with Watchlist/i });
    fireEvent.click(startRoomBtn);

    // Preserves existing manual Industry -> Languages -> Genres setup flow
    expect(await screen.findByText(/What kind of movies\?/i)).toBeInTheDocument();
    expect(screen.getByText(/Watchlist Room: prioritizing 2 unwatched movies first/i)).toBeInTheDocument();
    expect(screen.getByText(/1 unavailable saved title already excluded/i)).toBeInTheDocument();
  });

  it("rolls back only the failed movie on optimistic toggle failure without touching sibling updates, and supports pagination", async () => {
    let rejectFirstPatch!: (err: Error) => void;
    const firstPatchPromise = new Promise((_, reject) => {
      rejectFirstPatch = reject;
    });

    let patchCountFor101 = 0;
    vi.mocked(apiModule.apiRequest).mockImplementation((endpoint: string, init?: RequestInit) => {
      if (endpoint === "/api/watchlist/" && (!init?.method || init.method === "GET")) {
        return Promise.resolve({
          success: true,
          watchlist: sampleWatchlist.slice(0, 2),
          total_count: 3,
        });
      }
      if (endpoint === "/api/watchlist/?limit=100&offset=2") {
        return Promise.resolve({
          success: true,
          watchlist: [sampleWatchlist[2]],
          total_count: 3,
        });
      }
      if (endpoint === "/api/watchlist/101/" && init?.method === "PATCH") {
        patchCountFor101 += 1;
        return firstPatchPromise;
      }
      if (endpoint === "/api/watchlist/102/" && init?.method === "PATCH") {
        return Promise.resolve({ success: true });
      }
      return Promise.resolve({});
    });

    render(
      <MemoryRouter initialEntries={["/watchlist"]}>
        <Routes>
          <Route path="/watchlist" element={<WatchlistPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("Before Sunrise")).toBeInTheDocument();

    // Load more pagination
    const loadMoreBtn = screen.getByRole("button", { name: /Load more \(2 of 3\)/i });
    fireEvent.click(loadMoreBtn);
    expect(await screen.findByText("Mystery Runtime")).toBeInTheDocument();

    // Toggle item 101 (optimistic + duplicate-click protection) and item 102 (succeeds)
    const watchBtns = screen.getAllByRole("button", { name: /Mark Watched/i });
    fireEvent.click(watchBtns[0]);
    // Second rapid click on same button should be ignored while pending
    fireEvent.click(screen.getByRole("button", { name: /Saving…/i }));
    expect(patchCountFor101).toBe(1);

    // Succeed sibling item 102
    fireEvent.click(watchBtns[1]);

    // Fail item 101
    rejectFirstPatch(new Error("Network down"));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Couldn't update Watchlist/i);
    });

    // Item 102 kept its optimistic watched state ("Watch Again"), only 101 rolled back ("Retry")
    expect(screen.getByRole("button", { name: /Watch Again/i })).toBeInTheDocument();
  });
});

describe("Curatorial Hooks Whitespace Guard (DiscoverPage)", () => {
  it("hides whitespace-only explanation.reason instead of manufacturing empty quote boxes", async () => {
    const spotlightMovie = {
      id: 201,
      tmdb_id: 201,
      title: "In the Mood for Love",
      overview: "Two neighbors form an intimate bond.",
      poster_url: "https://example.com/mood.jpg",
      rating: 8.4,
      release_year: 2000,
      original_language: "zh",
      explanation: {
        reason: "   ",
        confidence: "HIGH",
        matched_signals: ["Romantic"],
      },
    };
    vi.mocked(apiModule.apiRequest).mockImplementation((endpoint: string) => {
      if (endpoint.includes("/api/your-archive/")) {
        return Promise.resolve({
          success: true,
          shelves: [
            {
              id: "recommended_for_you",
              title: "Recommended For You",
              icon: "auto_awesome",
              movies: [spotlightMovie],
            },
          ],
        });
      }
      if (endpoint.includes("/api/discover/")) {
        return Promise.resolve({ success: true, movies: [], has_more: false });
      }
      if (endpoint.includes("/api/watchlist/")) {
        return Promise.resolve({ watchlist: [] });
      }
      return Promise.resolve({ genres: [] });
    });

    render(
      <MemoryRouter initialEntries={["/discover?view=archive"]}>
        <DiscoverPage />
      </MemoryRouter>
    );

    const spotlightTitles = await screen.findAllByText("In the Mood for Love");
    expect(spotlightTitles.length).toBeGreaterThan(0);
    // Falls back cleanly to overview when reason is blank
    expect(screen.getByText(/Two neighbors form an intimate bond/i)).toBeInTheDocument();

    fireEvent.click(spotlightTitles[0]);
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(screen.queryByText(/Why we picked this/i)).toBeNull();
  });

  it("displays meaningful non-empty explanation on SoloQuickPickPage when present and skips cold-start boilerplate", async () => {
    window.sessionStorage.clear();
    vi.mocked(apiModule.apiRequest)
      .mockResolvedValueOnce({
        success: true,
        has_taste_history: false,
        confidence: "COLD_START",
      })
      .mockResolvedValueOnce({
        success: true,
        movies: [
          {
            id: 301,
            tmdb_id: 301,
            title: "Heat",
            overview: "Master thief vs detective.",
            poster_url: "https://example.com/heat.jpg",
            rating: 8.3,
            release_year: 1995,
            explanation: {
              reason: "Because you liked high-stakes crime thrillers",
              confidence: "HIGH",
              matched_signals: ["Crime"],
            },
          },
          {
            id: 302,
            tmdb_id: 302,
            title: "Collateral",
            overview: "Cab driver takes a contract killer.",
            poster_url: "https://example.com/collateral.jpg",
            rating: 7.5,
            release_year: 2004,
            explanation: {
              reason: "Editorial Selection: Highly rated in the Flick collection",
              confidence: "COLD_START",
              matched_signals: [],
            },
          },
        ],
      });

    render(
      <MemoryRouter initialEntries={["/solo-quick-pick"]}>
        <SoloQuickPickPage />
      </MemoryRouter>
    );

    const findBtn = await screen.findByRole("button", { name: /Find me a movie/i });
    fireEvent.click(findBtn);

    expect(await screen.findByText("Because you liked high-stakes crime thrillers")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Shortlist$/i }));

    await waitFor(() => {
      expect(screen.queryByText("Because you liked high-stakes crime thrillers")).toBeNull();
    });
    expect(screen.queryByText(/Editorial Selection: Highly rated/i)).toBeNull();
  });
});
