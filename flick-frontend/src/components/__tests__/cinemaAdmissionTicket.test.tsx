import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import CinemaAdmissionTicket from "../CinemaAdmissionTicket";

describe("CinemaAdmissionTicket Component", () => {
  it("renders the clean room creation card with clear actions", () => {
    const handleLaunch = vi.fn();
    const handleExplore = vi.fn();

    render(
      <CinemaAdmissionTicket
        onLaunch={handleLaunch}
        onExplore={handleExplore}
      />
    );

    expect(screen.getByText("Watch with a friend")).not.toBeNull();
    expect(screen.getByText(/Create a room, share the code/i)).not.toBeNull();

    const launchBtn = screen.getByRole("button", { name: /Start a Room/i });
    expect(launchBtn).not.toBeNull();
    expect(launchBtn.getAttribute("data-tour")).toBe("home-launch-deck");

    const exploreBtn = screen.getByRole("button", { name: /Browse Movies/i });
    expect(exploreBtn).not.toBeNull();
  });

  it("triggers onLaunch callback when Start a Room CTA is clicked", () => {
    const handleLaunch = vi.fn();
    render(<CinemaAdmissionTicket onLaunch={handleLaunch} />);

    const launchBtn = screen.getByRole("button", { name: /Start a Room/i });
    fireEvent.click(launchBtn);

    expect(handleLaunch).toHaveBeenCalledTimes(1);
  });
});
