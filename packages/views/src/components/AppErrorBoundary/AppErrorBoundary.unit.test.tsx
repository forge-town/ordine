import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppErrorBoundary } from "./AppErrorBoundary";

const CrashOnRender = ({ shouldCrash }: { shouldCrash: boolean }) => {
  if (shouldCrash) {
    throw new Error("Boom rendering route");
  }

  return <div>Healthy content</div>;
};

describe("AppErrorBoundary", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("catches render errors and provides home navigation and retry recovery", () => {
    const handleGoHome = vi.fn();
    const { rerender } = render(
      <AppErrorBoundary resetKey="/broken" onGoHome={handleGoHome}>
        <CrashOnRender shouldCrash />
      </AppErrorBoundary>,
    );

    expect(screen.getByTestId("app-error-fallback")).toBeInTheDocument();
    expect(screen.getByTestId("app-error-message")).toHaveTextContent("Boom rendering route");

    fireEvent.click(screen.getByTestId("error-boundary-home"));
    expect(handleGoHome).toHaveBeenCalledOnce();

    rerender(
      <AppErrorBoundary resetKey="/" onGoHome={handleGoHome}>
        <CrashOnRender shouldCrash={false} />
      </AppErrorBoundary>,
    );

    expect(screen.getByText("Healthy content")).toBeInTheDocument();
  });
});
