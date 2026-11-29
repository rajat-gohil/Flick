import "@testing-library/jest-dom/vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ThemeProvider } from "../context/ThemeContext";
import { safeExternalUrl } from "../lib/safeUrl";

const mockApiRequest = vi.fn();
const mockProvision = vi.fn();

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return {
    ...actual,
    apiRequest: (...args: unknown[]) => mockApiRequest(...args),
  };
});

vi.mock("../services/guestProvisionCoordinator", () => ({
  coordinateGuestProvisioning: (...args: unknown[]) => mockProvision(...args),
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

import EntryPage from "../pages/EntryPage";
import HomePage from "../pages/HomePage";
import StreamingOptions from "../components/StreamingOptions";

describe("Link Security, Accessibility & Routing Audit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("safeExternalUrl allows http/https and rejects javascript:, data:, relative, and malformed URLs", () => {
    expect(safeExternalUrl("https://www.youtube.com/watch?v=abc")).toBe(
      "https://www.youtube.com/watch?v=abc"
    );
    expect(safeExternalUrl("http://example.com/path")).toBe("http://example.com/path");
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(safeExternalUrl("DATA:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeExternalUrl("/relative/path")).toBeNull();
    expect(safeExternalUrl("")).toBeNull();
    expect(safeExternalUrl(null)).toBeNull();
  });

  it("EntryPage 'Browse Movies' footer link guest-provisions signed-out visitors before navigating to /discover?view=catalogue", async () => {
    mockProvision.mockResolvedValueOnce({
      success: true,
      token: "guest_tok_disc",
      user: { id: 12, is_guest: true },
    });

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route path="/" element={<EntryPage />} />
            <Route path="/discover" element={<div>Discover Catalogue Route</div>} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Browse Movies/i }));

    await waitFor(() => {
      expect(mockProvision).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Discover Catalogue Route")).toBeInTheDocument();
    });
  });

  it("HomePage recent screenings render as keyboard-accessible semantic buttons", async () => {
    localStorage.setItem("auth_token", "tok");
    mockApiRequest.mockImplementation((url: string) => {
      if (url.includes("/api/sessions/recent/")) {
        return Promise.resolve({
          sessions: [
            {
              id: 404,
              name: "Friday Sci-Fi",
              date: "Today",
              matches: 2,
              ended: false,
            },
          ],
        });
      }
      if (url.includes("curators-selection")) {
        return Promise.resolve({ success: true, movies: [] });
      }
      if (url.includes("/api/discover/")) {
        return Promise.resolve({ success: true, movies: [] });
      }
      return Promise.resolve({ success: true, sessions: [], watchlist: [] });
    });

    render(
      <MemoryRouter initialEntries={["/home"]}>
        <Routes>
          <Route path="/home" element={<HomePage />} />
          <Route path="/session/404" element={<div>Session 404 Route</div>} />
        </Routes>
      </MemoryRouter>
    );

    const screeningBtn = await screen.findByRole("button", { name: /Friday Sci-Fi/i });
    fireEvent.click(screeningBtn);

    await waitFor(() => {
      expect(screen.getByText("Session 404 Route")).toBeInTheDocument();
    });
  });

  it("StreamingOptions blocks unsafe non-http(s) URLs from rendering as clickable links", async () => {
    mockApiRequest.mockResolvedValueOnce({
      success: true,
      providers: [
        {
          id: 8,
          name: "UnsafeStream",
          logo_url: "",
          url: "javascript:alert(1)",
          type: "flatrate",
        },
        {
          id: 119,
          name: "SafeStream",
          logo_url: "",
          url: "https://www.primevideo.com/detail/123",
          type: "flatrate",
        },
      ],
      link: "javascript:void(0)",
    });

    render(<StreamingOptions movieId={999} movieTitle="Test Movie" />);

    await waitFor(() => {
      expect(screen.getByText("SafeStream")).toBeInTheDocument();
    });

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "https://www.primevideo.com/detail/123");
    expect(links[0]).toHaveAttribute("rel", "noopener noreferrer");
  });
});
