import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { render } from "../../test/test-wrapper";
import { PageLoadingState, type PageLoadingVariant } from "./PageLoadingState";
import { RouterPendingState } from "./RouterPendingState";

vi.mock("@tanstack/react-router", () => ({
  useHydrated: () => true,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const ALL_VARIANTS: PageLoadingVariant[] = [
  "canvas",
  "components",
  "connectors",
  "detail",
  "grid",
  "job-detail",
  "jobs",
  "list",
  "operations-grid",
  "operations-list",
  "pipelines",
  "runtimes",
  "skills",
  "table",
  "usage",
];

describe("PageLoadingState", () => {
  it.each(ALL_VARIANTS)("renders %s skeleton variant cleanly", (variant) => {
    const { container } = render(<PageLoadingState variant={variant} />);
    const status = screen.getByTestId("page-loading-state");
    expect(status).toHaveAttribute("role", "status");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveAttribute("data-slot", "page-loading-state");
    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
  });

  it("renders RouterPendingState with the 38px top header bar", () => {
    const { container } = render(<RouterPendingState />);
    expect(container.querySelector('[data-slot="page-top-bar"]')).toBeInTheDocument();
    expect(screen.getByTestId("page-loading-state")).toBeInTheDocument();
  });
});
