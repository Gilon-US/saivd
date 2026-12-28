/**
 * LogoutButton Component Tests
 */

import {render, screen, fireEvent, waitFor} from "@testing-library/react";
import {LogoutButton} from "../LogoutButton";
import {useRouter} from "next/navigation";
import {toast} from "sonner";
import {createClient} from "@/utils/supabase/client";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock("@/utils/supabase/client", () => ({
  createClient: jest.fn(),
}));

describe("LogoutButton Component", () => {
  const mockSignOut = jest.fn();
  const mockPush = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    (createClient as jest.Mock).mockReturnValue({
      auth: {
        signOut: mockSignOut,
      },
    });

    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
    });
  });

  it("renders logout button correctly", () => {
    render(<LogoutButton />);

    expect(screen.getByRole("button", {name: /log out/i})).toBeInTheDocument();
  });

  it("renders logout button with icon when showIcon is true", () => {
    render(<LogoutButton showIcon={true} />);

    const button = screen.getByRole("button", {name: /log out/i});
    expect(button.querySelector("svg")).toBeInTheDocument();
  });

  it("calls signOut and redirects on click", async () => {
    mockSignOut.mockResolvedValueOnce({error: null});

    render(<LogoutButton />);

    fireEvent.click(screen.getByRole("button", {name: /log out/i}));

    expect(mockSignOut).toHaveBeenCalled();

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith("Logged out successfully");
      expect(mockPush).toHaveBeenCalledWith("/login");
    });
  });

  it("redirects to custom path when redirectTo is provided", async () => {
    mockSignOut.mockResolvedValueOnce({error: null});

    render(<LogoutButton redirectTo="/custom-path" />);

    fireEvent.click(screen.getByRole("button", {name: /log out/i}));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/custom-path");
    });
  });

  it("shows error toast when logout fails", async () => {
    mockSignOut.mockResolvedValueOnce({error: new Error("Logout failed")});
    jest.spyOn(console, "error").mockImplementation(() => {});

    render(<LogoutButton />);

    fireEvent.click(screen.getByRole("button", {name: /log out/i}));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("Failed to log out");
      expect(mockPush).not.toHaveBeenCalled();
    });
  });

  it("disables button during logout process", async () => {
    mockSignOut.mockImplementationOnce(
      () => new Promise((resolve) => setTimeout(() => resolve({error: null}), 100))
    );

    render(<LogoutButton />);

    const button = screen.getByRole("button", {name: /log out/i});

    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(button).toHaveTextContent("Logging out...");

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalled();
    });
  });
});
