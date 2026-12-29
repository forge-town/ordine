import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { okAsync } from "neverthrow";
import { AuthProvider } from "../../auth";
import { render } from "../../test/test-wrapper";
import { LoginPageContent } from "./LoginPageContent";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
}));

describe("LoginPageContent", () => {
  it("renders a minimal login form with GitHub and Google icon buttons and no marketing fluff", () => {
    const signInWithGitHub = vi.fn().mockResolvedValue(undefined);
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);

    render(
      <AuthProvider
        value={{
          useSession: () => ({ data: null, isPending: false }),
          signInWithEmail: vi.fn().mockReturnValue(okAsync(undefined)),
          signUpWithEmail: vi.fn().mockReturnValue(okAsync(undefined)),
          signInWithGitHub,
          signInWithGoogle,
        }}
      >
        <LoginPageContent />
      </AuthProvider>,
    );

    expect(screen.queryByText(/Ordine Studio/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Composable AI workspace|可组合的 AI 工作区/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/private workspace|私有工作区/i)).not.toBeInTheDocument();

    const githubButton = screen.getByRole("button", { name: "GitHub" });
    const googleButton = screen.getByRole("button", { name: "Google" });
    expect(githubButton.querySelector("svg")).toBeInTheDocument();
    expect(googleButton.querySelector("svg")).toBeInTheDocument();

    fireEvent.click(githubButton);
    fireEvent.click(googleButton);
    expect(signInWithGitHub).toHaveBeenCalledWith("/");
    expect(signInWithGoogle).toHaveBeenCalledWith("/");
  });
});
