import "@testing-library/jest-dom/vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ThemeProvider } from "../context/ThemeContext";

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

import EntryPage from "../pages/EntryPage";
import RegisterPage from "../pages/RegisterPage";
import CreateSessionPage from "../pages/CreateSessionPage";

describe("Streamlined Onboarding & First-Swipe Flows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("lets a first-time visitor pick a movie solo directly from EntryPage without registering or profile steps", async () => {
    mockProvision.mockResolvedValueOnce({
      success: true,
      token: "guest_tok_solo",
      recovery_code: "ABCD-EFGH-IJKL-MNOP",
      user: { id: 91, is_guest: true },
    });

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route path="/" element={<EntryPage />} />
            <Route path="/solo-quick-pick" element={<div>Solo Deck Route</div>} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(screen.getByRole("button", { name: /Watch with a friend/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Watch alone/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Watch alone/i }));

    await waitFor(() => {
      expect(mockProvision).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Solo Deck Route")).toBeInTheDocument();
    });
  });

  it("navigates directly to /home after RegisterPage while keeping both separate legal checkboxes", async () => {
    mockApiRequest
      .mockResolvedValueOnce({ success: true, user_id: 55, display_name: "Rajat" })
      .mockResolvedValueOnce({ success: true, token: "reg_tok", username: "rajat@example.com" })
      .mockResolvedValueOnce({ success: true });

    render(
      <MemoryRouter initialEntries={["/register"]}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/home" element={<div>Home Route Reached</div>} />
          <Route path="/username" element={<div>Pen Name Trap</div>} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText("e.g. Rajat"), {
      target: { value: "Rajat" },
    });
    fireEvent.change(screen.getByPlaceholderText("Enter your email address"), {
      target: { value: "rajat@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("Create a password"), {
      target: { value: "Password123!" },
    });
    fireEvent.change(screen.getByPlaceholderText("Repeat your password"), {
      target: { value: "Password123!" },
    });

    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes).toHaveLength(2);
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[1]);

    fireEvent.click(screen.getByRole("button", { name: /Create Account/i }));

    await waitFor(() => {
      expect(screen.getByText("Home Route Reached")).toBeInTheDocument();
      expect(screen.queryByText("Pen Name Trap")).not.toBeInTheDocument();
    });
  });

  it("provides 1-tap Quick Start in CreateSessionPage using sensible defaults while keeping step-by-step setup", async () => {
    mockApiRequest.mockImplementation((endpoint: string) => {
      if (endpoint.startsWith("/api/genres/")) {
        return Promise.resolve({
          genres: [
            { id: 1, name: "Action" },
            { id: 4, name: "Comedy" },
            { id: 7, name: "Drama" },
          ],
        });
      }
      if (endpoint === "/api/sessions/create/") {
        return Promise.resolve({ id: 777, code: "QK7777" });
      }
      if (endpoint === "/api/sessions/genre/") {
        return Promise.resolve({ success: true });
      }
      return Promise.resolve({});
    });

    render(
      <MemoryRouter initialEntries={["/session/create"]}>
        <CreateSessionPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/What kind of movies/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Quick Start/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        "/api/sessions/create/",
        expect.objectContaining({ method: "POST" })
      );
      expect(screen.getByText(/QK7777/)).toBeInTheDocument();
    });
  });
});
