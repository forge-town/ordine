import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createStore } from "zustand/vanilla";
import { GlobalAgentDrawerContent } from "./GlobalAgentDrawerContent";
import { GlobalAgentSurfaceContent } from "./GlobalAgentSurfaceContent";

const routerMockState = { pathname: "/pipelines" };

const mockAgentStore = createStore<{
  capabilities: { enabled: boolean; toolCount: number } | null;
  isDrawerOpen: boolean;
  bootstrap: ReturnType<typeof vi.fn>;
  setDrawerOpen: (open: boolean) => void;
  updateContext: ReturnType<typeof vi.fn>;
  registerInvalidator: ReturnType<typeof vi.fn>;
  registerNavigator: ReturnType<typeof vi.fn>;
}>((set) => ({
  capabilities: { enabled: true, toolCount: 22 },
  isDrawerOpen: false,
  bootstrap: vi.fn(),
  setDrawerOpen: (open) => set({ isDrawerOpen: open }),
  updateContext: vi.fn(),
  registerInvalidator: vi.fn(),
  registerNavigator: vi.fn(),
}));

const mockSidebarStore = createStore<{ currentWorkspaceId: string }>(() => ({
  currentWorkspaceId: "default",
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@refinedev/core", () => ({
  useInvalidate: () => vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ history: { push: vi.fn() } }),
  useRouterState: ({ select }: { select: (state: { location: { pathname: string } }) => string }) =>
    select({ location: { pathname: routerMockState.pathname } }),
}));

vi.mock("../../store/sidebarStore", () => ({
  useSidebarStore: () => mockSidebarStore,
}));

vi.mock("./GlobalAgentControlProvider", async () => {
  const { useStore } = await import("zustand");

  return {
    useAgentControl: <T,>(selector: (state: ReturnType<typeof mockAgentStore.getState>) => T) =>
      useStore(mockAgentStore, selector),
    useOptionalAgentControlStore: () => mockAgentStore,
  };
});

vi.mock("./GlobalAgentPanel", () => ({
  GlobalAgentPanel: () => <div data-testid="global-agent-panel">Agent Panel Content</div>,
}));

describe("GlobalAgentSurfaceContent & GlobalAgentDrawerContent", () => {
  beforeEach(() => {
    routerMockState.pathname = "/pipelines";
    mockAgentStore.setState({
      capabilities: { enabled: true, toolCount: 22 },
      isDrawerOpen: false,
    });
  });

  it("toggles a docked right-side drawer without rendering a modal sheet overlay", () => {
    render(
      <div className="flex">
        <GlobalAgentSurfaceContent />
        <GlobalAgentDrawerContent />
      </div>,
    );

    const trigger = screen.getByTestId("agent-surface-open");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger.querySelector('[data-slot="ordine-mark"]')).not.toBeNull();
    expect(screen.queryByTestId("global-agent-drawer-shell")).not.toBeInTheDocument();

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("global-agent-drawer-region")).toHaveAttribute("data-state", "open");
    expect(screen.getByTestId("global-agent-drawer-shell")).toBeInTheDocument();
    expect(screen.getByTestId("global-agent-panel")).toBeInTheDocument();
    expect(document.querySelector('[data-slot="sheet-overlay"]')).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByTestId("global-agent-drawer-shell")).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("animates open and close states when motion is enabled before unmounting", async () => {
    const matchMediaSpy = vi.spyOn(globalThis, "matchMedia").mockImplementation((media) =>
      Object.assign(new EventTarget(), {
        media,
        matches: false,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
      }),
    );

    render(
      <div className="flex">
        <GlobalAgentSurfaceContent />
        <GlobalAgentDrawerContent />
      </div>,
    );

    fireEvent.click(screen.getByTestId("agent-surface-open"));
    expect(screen.getByTestId("global-agent-drawer-region")).toHaveAttribute(
      "data-state",
      "closed",
    );
    await waitFor(() => {
      expect(screen.getByTestId("global-agent-drawer-region")).toHaveAttribute(
        "data-state",
        "open",
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByTestId("global-agent-drawer-region")).toHaveAttribute(
      "data-state",
      "closed",
    );
    await waitFor(() => {
      expect(screen.queryByTestId("global-agent-drawer-shell")).not.toBeInTheDocument();
    });

    matchMediaSpy.mockRestore();
  });

  it("resizes the right-side drawer via keyboard on the resize handle", () => {
    mockAgentStore.setState({ isDrawerOpen: true });

    render(<GlobalAgentDrawerContent />);

    const shell = screen.getByTestId("global-agent-drawer-shell");
    const handle = screen.getByTestId("resize-handle-right");
    expect(shell).toHaveStyle({ width: "380px" });

    fireEvent.keyDown(handle, { key: "ArrowLeft" });
    expect(shell).toHaveStyle({ width: "388px" });
  });

  it("hides both trigger and global drawer on /canvas", () => {
    routerMockState.pathname = "/canvas";
    mockAgentStore.setState({ isDrawerOpen: true });

    render(
      <>
        <GlobalAgentSurfaceContent />
        <GlobalAgentDrawerContent />
      </>,
    );

    expect(screen.queryByTestId("agent-surface-open")).not.toBeInTheDocument();
    expect(screen.queryByTestId("global-agent-drawer-shell")).not.toBeInTheDocument();
  });

  it("renders the trigger immediately before capabilities finish loading and hides it only when explicitly disabled", () => {
    mockAgentStore.setState({ capabilities: null, isDrawerOpen: false });

    const { rerender } = render(
      <>
        <GlobalAgentSurfaceContent />
        <GlobalAgentDrawerContent />
      </>,
    );

    expect(screen.getByTestId("agent-surface-open")).toBeInTheDocument();

    mockAgentStore.setState({ capabilities: { enabled: false, toolCount: 0 } });
    rerender(
      <>
        <GlobalAgentSurfaceContent />
        <GlobalAgentDrawerContent />
      </>,
    );

    expect(screen.queryByTestId("agent-surface-open")).not.toBeInTheDocument();
  });
});
