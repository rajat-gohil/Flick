import "@testing-library/jest-dom/vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import SoloQuickPickPage from "../pages/SoloQuickPickPage";

const mockNavigate = vi.fn();
const mockApiRequest = vi.fn();

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("../lib/api", () => ({
  apiRequest: (...args: unknown[]) => mockApiRequest(...args),
}));

vi.mock("../components/CinemaHeader", () => ({
  default: () => <div data-testid="cinema-header" />,
}));

vi.mock("../components/BottomNav", () => ({
  default: () => <div data-testid="bottom-nav" />,
}));

vi.mock("../components/StreamingOptions", () => ({
  default: ({ movieId }: { movieId: number }) => (
    <div data-testid={`streaming-${movieId}`}>Streaming Options</div>
  ),
}));

vi.mock("../pages/SessionPage", () => ({
  MovieSwipeCard: ({
    movie,
    disabled,
  }: {
    movie: { id: number; title: string };
    disabled?: boolean;
  }) => (
    <div data-testid="swipe-card" data-disabled={String(Boolean(disabled))}>
      {movie.title}
    </div>
  ),
}));

vi.mock("../pages/DiscoverPage", () => ({
  MovieDetailSheet: ({ movie, onClose }: { movie: { title: string }; onClose: () => void }) => (
    <div data-testid="detail-sheet">
      <span>{movie.title}</span>
      <button type="button" onClick={onClose}>Close</button>
    </div>
  ),
}));

function makeMovies(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    id: idx + 1,
    title: `Movie ${idx + 1}`,
    release_year: 2020 + idx,
    runtime: 100 + idx * 5,
    rating: 8.2,
    genres: ["Drama"],
    poster_url: `https://example.com/${idx + 1}.jpg`,
  }));
}

function mockMetaResponse(overrides?: Record<string, unknown>) {
  return {
    success: true,
    has_taste_history: false,
    confidence: "COLD_START",
    total_eligible: 911,
    runtime_available_count: 100,
    available_languages: [
      { code: "en", count: 700 },
      { code: "hi", count: 120 },
    ],
    ...overrides,
  };
}

describe("SoloQuickPickPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it("shows single-screen setup card for cold-start users without auto-loading a deck", async () => {
    mockApiRequest.mockResolvedValueOnce(mockMetaResponse());

    render(
      <MemoryRouter>
        <SoloQuickPickPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith("/api/solo-quick-pick/?meta_only=1");
    });

    expect(screen.getByText(/1\. What are you in the mood for\?/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. Narrow it down/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /3\. More filters \(optional\)/i })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
    expect(screen.getByRole("button", { name: /Find my movies/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Use My Taste/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId("swipe-card")).not.toBeInTheDocument();
    expect(mockApiRequest).toHaveBeenCalledTimes(1);
  });

  it("shows Use My Taste and Surprise Me shortcuts for returning users while keeping manual setup", async () => {
    mockApiRequest
      .mockResolvedValueOnce(
        mockMetaResponse({ has_taste_history: true, confidence: "HIGH" })
      )
      .mockResolvedValueOnce({
        success: true,
        movies: makeMovies(2),
        count: 2,
        personalized: true,
        confidence: "HIGH",
      });

    render(
      <MemoryRouter>
        <SoloQuickPickPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Use My Taste/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Surprise Me/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/1\. What are you in the mood for\?/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Use My Taste/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenLastCalledWith("/api/solo-quick-pick/?limit=10&mode=taste");
      expect(screen.getByTestId("swipe-card")).toHaveTextContent("Movie 1");
    });

    // Change setup and trigger Surprise Me
    fireEvent.click(screen.getByRole("button", { name: /Change Setup/i }));
    mockApiRequest.mockResolvedValueOnce({
      success: true,
      movies: makeMovies(1),
      count: 1,
      personalized: false,
      confidence: "COLD_START",
    });
    fireEvent.click(screen.getByRole("button", { name: /Surprise Me/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenLastCalledWith("/api/solo-quick-pick/?limit=10&mode=surprise");
    });
  });

  it("submits mood, intensity, language, era, runtime, format, and AND genres via progressive disclosure", async () => {
    mockApiRequest
      .mockResolvedValueOnce(mockMetaResponse({ runtime_available_count: 0 }))
      .mockResolvedValueOnce({
        success: true,
        movies: makeMovies(10),
        count: 10,
        personalized: false,
        confidence: "COLD_START",
      });

    render(
      <MemoryRouter>
        <SoloQuickPickPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Runtime metadata isn't populated yet for the local catalogue/i)
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Unsettled & Haunted/i }));
    fireEvent.click(screen.getByRole("button", { name: /Full commitment/i }));
    fireEvent.change(screen.getByLabelText("Language"), { target: { value: "hi" } });
    fireEvent.change(screen.getByLabelText("Release era"), { target: { value: "2010s" } });
    fireEvent.click(screen.getByRole("button", { name: /≤ 2h$/i }));

    fireEvent.click(screen.getByRole("button", { name: /3\. More filters \(optional\)/i }));
    expect(screen.getByText(/Movies must match all selected genres/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Animation$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Horror$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Thriller$/i }));

    fireEvent.click(screen.getByRole("button", { name: /Find my movies/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenLastCalledWith(
        "/api/solo-quick-pick/?limit=10&mood=unsettled_haunted&intensity=heavy&language=hi&era=2010s&media_format=animation&genres=Horror%2CThriller&max_runtime=120"
      );
      expect(screen.getByTestId("swipe-card")).toHaveTextContent("Movie 1");
    });
  });

  it("shows partial-deck count, honest shortage message, and targeted single-filter relaxation", async () => {
    mockApiRequest
      .mockResolvedValueOnce(mockMetaResponse())
      .mockResolvedValueOnce({
        success: true,
        movies: makeMovies(3),
        count: 3,
        pool_info: {
          requested_limit: 10,
          returned_count: 3,
          pre_runtime_count: 3,
          known_runtime_count: 3,
          unknown_runtime_count: 0,
          missing_runtime_excluded: 0,
          shortage_reason: "narrow_filters",
          message: "Only 3 movies matched all of your selected filters.",
          relaxation_options: [
            { filter: "genres", label: "Clear selected genres", estimated_count: 12 },
          ],
        },
      })
      .mockResolvedValueOnce({
        success: true,
        movies: makeMovies(10),
        count: 10,
      });

    render(
      <MemoryRouter>
        <SoloQuickPickPage />
      </MemoryRouter>
    );

    await waitFor(() => expect(mockApiRequest).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: /3\. More filters \(optional\)/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Animation$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Horror$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Find my movies/i }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(/Showing 3 matching movies/i);
      expect(screen.getByRole("button", { name: /Clear selected genres \(12\)/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Clear selected genres \(12\)/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenLastCalledWith(
        "/api/solo-quick-pick/?limit=10&media_format=animation"
      );
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });
  });

  it("distinguishes missing runtime metadata shortage from genuine zero matches", async () => {
    mockApiRequest
      .mockResolvedValueOnce(mockMetaResponse({ runtime_available_count: 0 }))
      .mockResolvedValueOnce({
        success: true,
        movies: [],
        count: 0,
        pool_info: {
          requested_limit: 10,
          returned_count: 0,
          pre_runtime_count: 25,
          known_runtime_count: 0,
          unknown_runtime_count: 25,
          missing_runtime_excluded: 25,
          shortage_reason: "missing_runtime_metadata",
          message:
            "Runtime data isn't recorded yet for 25 matching movies, so a strict ≤ 90m cap could not verify any matches.",
          relaxation_options: [
            { filter: "max_runtime", label: "Remove ≤ 90m runtime cap", estimated_count: 25 },
          ],
        },
      })
      .mockResolvedValueOnce({
        success: true,
        movies: makeMovies(10),
        count: 10,
      });

    render(
      <MemoryRouter>
        <SoloQuickPickPage />
      </MemoryRouter>
    );

    await waitFor(() => expect(mockApiRequest).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: /≤ 90m/i }));
    fireEvent.click(screen.getByRole("button", { name: /Find my movies/i }));

    await waitFor(() => {
      expect(screen.getByText(/Runtime data unavailable for matching movies/i)).toBeInTheDocument();
      expect(screen.getByText(/Runtime data isn't recorded yet for 25 matching movies/i)).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /Remove ≤ 90m runtime cap \(25\)/i })
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Remove ≤ 90m runtime cap \(25\)/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenLastCalledWith("/api/solo-quick-pick/?limit=10");
      expect(screen.getByTestId("swipe-card")).toHaveTextContent("Movie 1");
    });
  });

  it("preserves Pass, Shortlist, Undo, Watch Tonight, Review Passed, and comparison decision flows", async () => {
    mockApiRequest
      .mockResolvedValueOnce(mockMetaResponse())
      .mockResolvedValueOnce({
        success: true,
        movies: makeMovies(3),
        count: 3,
      });

    render(
      <MemoryRouter>
        <SoloQuickPickPage />
      </MemoryRouter>
    );

    await waitFor(() => expect(mockApiRequest).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: /Find my movies/i }));

    await waitFor(() => {
      expect(screen.getByTestId("swipe-card")).toHaveTextContent("Movie 1");
    });

    fireEvent.click(screen.getByRole("button", { name: /^Pass$/i }));
    expect(screen.getByTestId("swipe-card")).toHaveTextContent("Movie 2");

    fireEvent.click(screen.getByRole("button", { name: /^Undo$/i }));
    expect(screen.getByTestId("swipe-card")).toHaveTextContent("Movie 1");

    fireEvent.click(screen.getByRole("button", { name: /^Shortlist$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Shortlist$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Pass$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Compare your 2 shortlisted picks/i)).toBeInTheDocument();
      expect(screen.getByText("Movie 1")).toBeInTheDocument();
      expect(screen.getByText("Movie 2")).toBeInTheDocument();
    });

    // Undo from decision back to card 3 and commit Watch Tonight
    fireEvent.click(screen.getByRole("button", { name: /Undo Last Swipe/i }));
    expect(screen.getByTestId("swipe-card")).toHaveTextContent("Movie 3");
    fireEvent.click(screen.getByRole("button", { name: /^Watch Tonight$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Locked In For Tonight/i)).toBeInTheDocument();
      expect(screen.getByTestId("streaming-3")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Pass$/i })).not.toBeInTheDocument();
    });
  });

  it("restores valid sessionStorage deck state without refetching and rejects malformed state", async () => {
    mockApiRequest.mockResolvedValueOnce(mockMetaResponse());
    sessionStorage.setItem("flick_solo_quick_pick_v2", "{bad-json");
    const { unmount } = render(
      <MemoryRouter>
        <SoloQuickPickPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText(/Dial in tonight's pick/i)).toBeInTheDocument();
    });
    unmount();

    vi.clearAllMocks();
    mockApiRequest.mockResolvedValueOnce(mockMetaResponse());
    sessionStorage.setItem(
      "flick_solo_quick_pick_v2",
      JSON.stringify({
        phase: "deck",
        deck: makeMovies(2),
        currentIndex: 1,
        shortlisted: [],
        passed: [],
        undoHistory: [],
        committedMovie: null,
        selectedMood: "mind_blown",
        selectedIntensity: null,
        selectedLanguage: "en",
        selectedEra: null,
        selectedFormat: "any",
        selectedGenres: [],
        maxRuntime: null,
        poolInfo: null,
      })
    );
    render(
      <MemoryRouter>
        <SoloQuickPickPage />
      </MemoryRouter>
    );
    expect(screen.getByTestId("swipe-card")).toHaveTextContent("Movie 2");
    expect(mockApiRequest).not.toHaveBeenCalledWith("/api/solo-quick-pick/?limit=10");
  });

  it("displays API error cleanly with Try Again and supports keyboard shortcuts", async () => {
    mockApiRequest
      .mockResolvedValueOnce(mockMetaResponse())
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce({
        success: true,
        movies: makeMovies(3),
        count: 3,
      });

    render(
      <MemoryRouter>
        <SoloQuickPickPage />
      </MemoryRouter>
    );

    await waitFor(() => expect(mockApiRequest).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: /Find my movies/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Network error");
      expect(screen.getByRole("button", { name: /Try Again/i })).toBeEnabled();
    });

    fireEvent.click(screen.getByRole("button", { name: /Try Again/i }));
    await waitFor(() => expect(screen.getByTestId("swipe-card")).toHaveTextContent("Movie 1"));

    (document.activeElement as HTMLElement | null)?.blur?.();
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByTestId("swipe-card")).toHaveTextContent("Movie 2");
    fireEvent.keyDown(window, { key: "z" });
    expect(screen.getByTestId("swipe-card")).toHaveTextContent("Movie 1");
    fireEvent.keyDown(window, { key: "i" });
    expect(screen.getByTestId("detail-sheet")).toHaveTextContent("Movie 1");
    fireEvent.click(screen.getByRole("button", { name: /^Close$/i }));
    fireEvent.keyDown(window, { key: "Enter" });
    await waitFor(() => {
      expect(screen.getByText(/Locked In For Tonight/i)).toBeInTheDocument();
    });
  });
});
