import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "../../context/ThemeContext";
import WatchlistPage from "../WatchlistPage";
import SessionPage from "../SessionPage";
import GuestConvertPage from "../GuestConvertPage";

const mockApiRequest = vi.fn();

vi.mock("../../lib/api", async () => {
  const actual = await vi.importActual<typeof import("../../lib/api")>("../../lib/api");
  return {
    ...actual,
    apiRequest: (...args: unknown[]) => mockApiRequest(...args),
    getWsUrl: () => "ws://localhost:8000/ws/session/55/",
    getBaseUrl: () => "http://127.0.0.1:8000",
  };
});

vi.mock("../../lib/tutorial", () => ({
  hasSeenTour: () => true,
  markTourFinished: vi.fn(),
}));

vi.mock("../../lib/analytics", () => ({
  trackEvent: vi.fn(),
  identifyUser: vi.fn(),
  resetAnalyticsIdentity: vi.fn(),
}));

const sampleItems = [
  {
    id: 1,
    movie_id: 101,
    movie_title: "Before Sunrise",
    poster_url: null,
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
    poster_url: null,
    rating: 7.7,
    release_year: 1998,
    runtime: 81,
    is_eligible: true,
    trailer_url: null,
    session_id: null,
    added_at: "2026-11-02T00:00:00Z",
    watched: false,
  },
];

describe("Guest-to-Member Conversion Prompts & Simplified Form", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  describe("Watchlist Milestone Conversion Card", () => {
    it("does NOT render when guest has fewer than 2 Watchlist entries", async () => {
      window.localStorage.setItem("auth_token", "guest_tok");
      window.localStorage.setItem("is_guest", "true");
      mockApiRequest.mockResolvedValueOnce({
        success: true,
        watchlist: [sampleItems[0]],
        total_count: 1,
      });

      render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/watchlist"]}>
            <Routes>
              <Route path="/watchlist" element={<WatchlistPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      await waitFor(() => {
        expect(screen.getByText("Before Sunrise")).toBeInTheDocument();
      });
      expect(screen.queryByTestId("watchlist-guest-convert-card")).toBeNull();
    });

    it("renders with accurate count for guests with >= 2 Watchlist entries and navigates to /convert?from=watchlist", async () => {
      window.localStorage.setItem("auth_token", "guest_tok");
      window.localStorage.setItem("is_guest", "true");
      mockApiRequest.mockResolvedValueOnce({
        success: true,
        watchlist: sampleItems,
        total_count: 2,
      });

      render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/watchlist"]}>
            <Routes>
              <Route path="/watchlist" element={<WatchlistPage />} />
              <Route path="/convert" element={<GuestConvertPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      const card = await screen.findByTestId("watchlist-guest-convert-card");
      expect(card).toBeInTheDocument();
      expect(card.textContent).toContain("Keep your 2 Watchlist movies easy to recover");
      expect(card.textContent).toContain("saved on your guest account");
      expect(card.textContent).not.toContain("stored only in this browser");

      fireEvent.click(screen.getByRole("button", { name: /link email/i }));
      await waitFor(() => {
        expect(screen.getByRole("heading", { name: /Keep Your Watchlist/i })).toBeInTheDocument();
      });
    });

    it("stays dismissed for the current browsing session when navigating away and returning", async () => {
      window.localStorage.setItem("auth_token", "guest_tok");
      window.localStorage.setItem("is_guest", "true");
      mockApiRequest.mockResolvedValue({
        success: true,
        watchlist: sampleItems,
        total_count: 2,
      });

      const { unmount } = render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/watchlist"]}>
            <Routes>
              <Route path="/watchlist" element={<WatchlistPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      await screen.findByTestId("watchlist-guest-convert-card");
      fireEvent.click(screen.getByRole("button", { name: /dismiss save account prompt/i }));
      expect(screen.queryByTestId("watchlist-guest-convert-card")).toBeNull();

      // Re-mount / navigate back within the same browsing session
      unmount();
      render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/watchlist"]}>
            <Routes>
              <Route path="/watchlist" element={<WatchlistPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      await waitFor(() => {
        expect(screen.getByText("Before Sunrise")).toBeInTheDocument();
      });
      expect(screen.queryByTestId("watchlist-guest-convert-card")).toBeNull();
    });

    it("NEVER renders Watchlist conversion card for authenticated registered users", async () => {
      window.localStorage.setItem("auth_token", "member_tok");
      window.localStorage.setItem("is_guest", "false");
      mockApiRequest.mockResolvedValueOnce({
        success: true,
        watchlist: sampleItems,
        total_count: 2,
      });

      render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/watchlist"]}>
            <Routes>
              <Route path="/watchlist" element={<WatchlistPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      await waitFor(() => {
        expect(screen.getByText("Before Sunrise")).toBeInTheDocument();
      });
      expect(screen.queryByTestId("watchlist-guest-convert-card")).toBeNull();
    });
  });

  describe("Post-Match Conversion Card in Room Matches Recap", () => {
    function setupSessionRecapMocks(userRole: "host" | "guest", matchesPayload: unknown[]) {
      mockApiRequest.mockImplementation((url: string) => {
        if (url === "/api/sessions/55/") {
          return Promise.resolve({
            success: true,
            session: {
              id: 55,
              code: "ROOM55",
              host_joined: true,
              guest_joined: true,
              ended: true,
              preferences_set: true,
              user_role: userRole,
              host_display_name: "Host User",
              guest_display_name: "Guest Partner",
              reviewed_count: 6,
              matched_count: matchesPayload.length,
            },
          });
        }
        if (url.startsWith("/api/matches/")) {
          return Promise.resolve({ success: true, matches: matchesPayload });
        }
        if (url === "/api/watchlist/") {
          return Promise.resolve({ success: true, watchlist: [] });
        }
        return Promise.resolve({ success: true });
      });
    }

    it("does NOT show post-match card when room concludes with zero matches", async () => {
      window.localStorage.setItem("auth_token", "guest_tok");
      window.localStorage.setItem("is_guest", "true");
      setupSessionRecapMocks("host", []);

      render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/session/55"]}>
            <Routes>
              <Route path="/session/:id" element={<SessionPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      await screen.findByText(/No matching titles found in this session/i);
      expect(screen.queryByTestId("post-match-guest-convert-card")).toBeNull();
    });

    it("shows post-match card for guest host with multiple matches using real match count and routes to /convert?from=match", async () => {
      window.localStorage.setItem("auth_token", "guest_host_tok");
      window.localStorage.setItem("is_guest", "true");
      setupSessionRecapMocks("host", [
        { session_id: 55, movie_id: 1, movie_title: "Arrival", rating: 7.9 },
        { session_id: 55, movie_id: 2, movie_title: "Her", rating: 8.0 },
      ]);

      render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/session/55"]}>
            <Routes>
              <Route path="/session/:id" element={<SessionPage />} />
              <Route path="/convert" element={<GuestConvertPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      const card = await screen.findByTestId("post-match-guest-convert-card");
      expect(card).toBeInTheDocument();
      expect(card.textContent).toContain("Keep all 2 matched films handy");
      expect(card.textContent).toContain("preserves your existing guest account");

      // Match items remain accessible
      expect(screen.getByText("Arrival")).toBeInTheDocument();
      expect(screen.getByText("Her")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /link email/i }));
      await waitFor(() => {
        expect(screen.getByRole("heading", { name: /Keep Your Room Matches/i })).toBeInTheDocument();
      });
    });

    it("shows post-match card for guest joiner (user_role='guest', is_guest='true') using matched title", async () => {
      window.localStorage.setItem("auth_token", "guest_joiner_tok");
      window.localStorage.setItem("is_guest", "true");
      setupSessionRecapMocks("guest", [
        { session_id: 55, movie_id: 9, movie_title: "Past Lives", rating: 8.1 },
      ]);

      render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/session/55"]}>
            <Routes>
              <Route path="/session/:id" element={<SessionPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      const card = await screen.findByTestId("post-match-guest-convert-card");
      expect(card.textContent).toContain('Keep "Past Lives" easy to revisit');
    });

    it("NEVER shows post-match card for authenticated users regardless of room role (host or joiner)", async () => {
      // Authenticated room joiner (user_role === "guest", account is_guest === "false")
      window.localStorage.setItem("auth_token", "member_tok");
      window.localStorage.setItem("is_guest", "false");
      setupSessionRecapMocks("guest", [
        { session_id: 55, movie_id: 1, movie_title: "Arrival", rating: 7.9 },
      ]);

      const { unmount } = render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/session/55"]}>
            <Routes>
              <Route path="/session/:id" element={<SessionPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      await screen.findByText("Arrival");
      expect(screen.queryByTestId("post-match-guest-convert-card")).toBeNull();
      unmount();

      // Authenticated host
      setupSessionRecapMocks("host", [
        { session_id: 55, movie_id: 1, movie_title: "Arrival", rating: 7.9 },
      ]);
      render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/session/55"]}>
            <Routes>
              <Route path="/session/:id" element={<SessionPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      await screen.findByText("Arrival");
      expect(screen.queryByTestId("post-match-guest-convert-card")).toBeNull();
    });
  });

  describe("Simplified GuestConvertPage Security & UX", () => {
    it("renders only email and password inputs, supports password visibility toggle, and ignores URL count params", () => {
      window.localStorage.setItem("auth_token", "guest_tok");
      window.localStorage.setItem("is_guest", "true");

      render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/convert?from=watchlist&count=999"]}>
            <Routes>
              <Route path="/convert" element={<GuestConvertPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      expect(screen.getByRole("heading", { name: /Keep Your Watchlist/i })).toBeInTheDocument();
      expect(screen.queryByText(/999/)).toBeNull();
      expect(screen.queryByPlaceholderText("Your name")).toBeNull();
      expect(screen.queryByPlaceholderText("Re-type your password")).toBeNull();

      const pwInput = screen.getByPlaceholderText("Minimum 6 characters") as HTMLInputElement;
      expect(pwInput.type).toBe("password");
      fireEvent.click(screen.getByRole("button", { name: /show password/i }));
      expect(pwInput.type).toBe("text");
    });
  });
});
