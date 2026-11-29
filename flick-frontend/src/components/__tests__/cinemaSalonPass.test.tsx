import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import CinemaSalonPass from "../CinemaSalonPass";

describe("CinemaSalonPass Component", () => {
  it("renders the clean room-code join card and accessible controls", () => {
    const handleJoin = vi.fn();
    const setJoinCode = vi.fn();

    render(
      <CinemaSalonPass
        joinCode=""
        setJoinCode={setJoinCode}
        onJoin={handleJoin}
        loading={false}
      />
    );

    expect(screen.getByText("Join with a room code")).not.toBeNull();
    expect(screen.getByPlaceholderText("Room code (e.g. ABC123)")).not.toBeNull();
    expect(screen.getByLabelText("Join room")).not.toBeNull();
  });

  it("sanitizes input to uppercase alphanumeric characters capped at 6 chars", () => {
    const setJoinCode = vi.fn();

    render(
      <CinemaSalonPass
        joinCode=""
        setJoinCode={setJoinCode}
        onJoin={vi.fn()}
        loading={false}
      />
    );

    const input = screen.getByPlaceholderText("Room code (e.g. ABC123)");
    fireEvent.change(input, { target: { value: "abc-123_xyz" } });

    expect(setJoinCode).toHaveBeenCalledWith("ABC123");
  });

  it("triggers onJoin when button is clicked or Enter is pressed with valid code", () => {
    const handleJoin = vi.fn();

    render(
      <CinemaSalonPass
        joinCode="ABC123"
        setJoinCode={vi.fn()}
        onJoin={handleJoin}
        loading={false}
      />
    );

    const button = screen.getByLabelText("Join room");
    fireEvent.click(button);
    expect(handleJoin).toHaveBeenCalledTimes(1);

    const input = screen.getByPlaceholderText("Room code (e.g. ABC123)");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(handleJoin).toHaveBeenCalledTimes(2);
  });

  it("displays error message in an accessible alert role", () => {
    render(
      <CinemaSalonPass
        joinCode="BADCOD"
        setJoinCode={vi.fn()}
        onJoin={vi.fn()}
        loading={false}
        error="Invalid or expired session code"
      />
    );

    const alert = screen.getByRole("alert");
    expect(alert).not.toBeNull();
    expect(screen.getByText("Invalid or expired session code")).not.toBeNull();
  });
});
