import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import HomePage from "../pages/HomePage";

const mockApiRequest = vi.fn();
const mockNavigate = vi.fn();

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

vi.mock("../lib/analytics", () => ({
  trackEvent: vi.fn(),
  identifyUser: vi.fn(),
  resetAnalyticsIdentity: vi.fn(),
}));

vi.mock("../lib/tutorial", () => ({
  hasSeenTour: () => true,
  markTourFinished: vi.fn(),
}));

vi.mock("../components/CuratorsDoubleFeature", () => ({
  default: () => <div data-testid="double-feature-stub" />,
}));

function renderHome() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>
  );
}

describe("HomePage Featured Movie & Room Actions fixes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("auth_token", "test-token");
    localStorage.setItem("username", "testuser");
  });

  it("renders Recent Rooms section and action cards with semantic theme tokens instead of hardcoded dark colors", async () => {
    mockApiRequest.mockImplementation((url: string) => {
      if (url.includes("curators-selection")) {
        return Promise.resolve({ success: true, movies: [] });
      }
      if (url.includes("/api/discover/")) {
        return Promise.resolve({ success: true, movies: [] });
      }
      return Promise.resolve({ success: true, sessions: [], watchlist: [] });
    });

    const { container } = renderHome();

    const startRoomBtn = await screen.findByRole("button", { name: /start a room/i });
    const roomCard = startRoomBtn.closest("div.rounded-2xl");
    expect(roomCard).not.toBeNull();
    expect(roomCard?.className).toContain("bg-surface");
    expect(roomCard?.className).toContain("text-foreground");
    expect(startRoomBtn.className).toContain("bg-primary");
    expect(startRoomBtn.className).toContain("text-primary-foreground");
    expect(container.innerHTML).not.toContain("bg-[#141614]");
    expect(container.innerHTML).not.toContain("bg-stone-900");
    expect(container.innerHTML).not.toContain("bg-black/40");
  });

  it("renders fallback card on empty featured movie response with Browse Movies link", async () => {
    mockApiRequest.mockImplementation((url: string) => {
      if (url.includes("curators-selection")) {
        return Promise.resolve({ success: true, movies: [] });
      }
      if (url.includes("/api/discover/")) {
        return Promise.resolve({ success: true, movies: [] });
      }
      return Promise.resolve({ success: true, sessions: [], watchlist: [] });
    });

    renderHome();

    const fallback = await screen.findByTestId("curator-fallback-card");
    expect(fallback.getAttribute("data-state")).toBe("empty");
    expect(fallback.textContent).toContain("Featured movie is temporarily unavailable");

    fireEvent.click(within(fallback).getByRole("button", { name: /browse movies/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/discover?view=catalogue");
  });

  it("renders fallback card on error, deduplicates concurrent retries, and recovers on success", async () => {
    let attempt = 0;
    let resolveRetry: ((v: unknown) => void) | null = null;

    mockApiRequest.mockImplementation((url: string) => {
      if (url.includes("curators-selection")) {
        attempt += 1;
        if (attempt === 1) {
          return Promise.reject(new Error("Network error"));
        }
        return new Promise((res) => {
          resolveRetry = res;
        });
      }
      if (url.includes("/api/discover/")) {
        return Promise.reject(new Error("Fallback error"));
      }
      return Promise.resolve({ success: true, sessions: [], watchlist: [] });
    });

    renderHome();

    const fallback = await screen.findByTestId("curator-fallback-card");
    expect(fallback.getAttribute("data-state")).toBe("error");

    const retryBtn = screen.getByRole("button", { name: /retry/i });
    fireEvent.click(retryBtn);
    fireEvent.click(retryBtn);

    expect(
      mockApiRequest.mock.calls.filter(([u]) => String(u).includes("curators-selection")).length
    ).toBe(2);

    expect(screen.getByText(/loading featured movie/i)).toBeTruthy();

    resolveRetry!({
      success: true,
      confidence: "HIGH",
      movies: [
        {
          id: 99,
          tmdb_id: 999,
          title: "Recovered Spotlight Film",
          overview: "A recovered selection.",
          poster_url: "/recovered.jpg",
          rating: 8.4,
          release_year: 2021,
        },
      ],
    });

    await waitFor(() => {
      expect(screen.getByText("Recovered Spotlight Film")).toBeTruthy();
    });
    expect(screen.queryByTestId("curator-fallback-card")).toBeNull();
  });
});
