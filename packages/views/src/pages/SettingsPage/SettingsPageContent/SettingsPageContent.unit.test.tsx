import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PlatformProvider, type PlatformCapabilities } from "../../../platform";
import { SettingsPageContent } from "./SettingsPageContent";

vi.mock("../../AgentsPage", () => ({
  AgentsPage: () => <div>AgentsPage</div>,
}));
vi.mock("../../ComponentsPage", () => ({
  ComponentsPage: () => <div>ComponentsPage</div>,
}));
vi.mock("../../ConnectorsPage", () => ({
  ConnectorsPage: () => <div>ConnectorsPage</div>,
}));
vi.mock("../../DistillationsPage", () => ({
  DistillationsPage: () => <div>DistillationsPage</div>,
}));
vi.mock("../../JobsPage", () => ({
  JobsPage: () => <div>JobsPage</div>,
}));
vi.mock("../../ObjectsPage", () => ({
  ObjectsPage: () => <div>ObjectsPage</div>,
}));
vi.mock("../../OperationsPage", () => ({
  OperationsPage: () => <div>OperationsPage</div>,
}));
vi.mock("../../PipelinesPage", () => ({
  PipelinesPage: () => <div>PipelinesPage</div>,
}));
vi.mock("../../RuntimeDetailPage", () => ({
  RuntimeDetailPage: ({
    runtimeIdOverride,
    onBack: handleBack,
    onEdit: handleEdit,
  }: {
    runtimeIdOverride?: string;
    onBack?: () => void;
    onEdit?: () => void;
  }) => (
    <div>
      <span>RuntimeDetailPage:{runtimeIdOverride}</span>
      <button type="button" onClick={handleBack}>
        BackToRuntimes
      </button>
      <button type="button" onClick={handleEdit}>
        EditRuntime
      </button>
    </div>
  ),
}));
vi.mock("../../RuntimeEditPage", () => ({
  RuntimeEditPage: ({
    runtimeIdOverride,
    onBack: handleBack,
  }: {
    runtimeIdOverride?: string;
    onBack?: () => void;
  }) => (
    <div>
      <span>RuntimeEditPage:{runtimeIdOverride}</span>
      <button type="button" onClick={handleBack}>
        BackToDetail
      </button>
    </div>
  ),
}));
vi.mock("../../RuntimesPage", () => ({
  RuntimesPage: ({
    onConfigureRuntime,
  }: {
    onConfigureRuntime?: (runtimeConfigId: string) => void;
  }) => {
    const handleConfigureZCode = () => onConfigureRuntime?.("local-zcode");

    return (
      <div>
        <span>RuntimesPage</span>
        <button type="button" onClick={handleConfigureZCode}>
          ConfigureZCode
        </button>
      </div>
    );
  },
}));
vi.mock("../../SchedulePage", () => ({
  SchedulePage: () => <div>SchedulePage</div>,
}));
vi.mock("../../SkillsPage", () => ({
  SkillsPage: () => <div>SkillsPage</div>,
}));
vi.mock("../../UsagePage", () => ({
  UsagePage: () => <div>UsagePage</div>,
}));

vi.mock("../sections", () => ({
  AdvancedSection: () => <div>AdvancedSection</div>,
  AppearanceSection: () => <div>AppearanceSection</div>,
  AutonomySection: () => <div>AutonomySection</div>,
  DefaultsSection: () => <div>DefaultsSection</div>,
  DeveloperSection: () => <div>DeveloperSection</div>,
  LanguageSection: () => <div>LanguageSection</div>,
  NotificationsSection: () => <div>NotificationsSection</div>,
  WorkspaceSection: () => <div>WorkspaceSection</div>,
}));

describe("SettingsPageContent", () => {
  it("renders settings layout without a redundant top header bar", () => {
    const { container } = render(<SettingsPageContent />);
    expect(container.querySelector('[data-slot="page-top-bar"]')).toBeNull();
    expect(screen.getByTestId("settings-content-pane")).toBeInTheDocument();
  });

  it("renders navigation sidebar items", () => {
    render(<SettingsPageContent />);
    expect(screen.getByRole("button", { name: "语言与地区" })).toBeTruthy();
    expect(screen.getByText("通知")).toBeTruthy();
    expect(screen.getByText("默认项")).toBeTruthy();
    expect(screen.getByRole("button", { name: "工作区" })).toBeTruthy();
  });

  it("renders LanguageSection by default", () => {
    render(<SettingsPageContent />);
    expect(screen.getByText("LanguageSection")).toBeTruthy();
  });

  it("switches sections from the navigation without duplicating sidebar pipeline items", () => {
    render(<SettingsPageContent />);
    expect(screen.queryByTestId("settings-nav-pipelines")).not.toBeInTheDocument();
    expect(screen.queryByTestId("settings-nav-jobs")).not.toBeInTheDocument();
    expect(screen.queryByTestId("settings-nav-schedule")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("settings-nav-defaults"));
    expect(screen.getByText("DefaultsSection")).toBeTruthy();

    fireEvent.click(screen.getByTestId("settings-nav-runtimes"));
    expect(screen.getByText("RuntimesPage")).toBeTruthy();

    fireEvent.click(screen.getByTestId("settings-nav-agents"));
    expect(screen.getByText("AgentsPage")).toBeTruthy();

    fireEvent.click(screen.getByTestId("settings-nav-skills"));
    expect(screen.getByText("SkillsPage")).toBeTruthy();

    fireEvent.click(screen.getByTestId("settings-nav-connectors"));
    expect(screen.getByText("ConnectorsPage")).toBeTruthy();

    fireEvent.click(screen.getByTestId("settings-nav-operations"));
    expect(screen.getByText("OperationsPage")).toBeTruthy();

    fireEvent.click(screen.getByTestId("settings-nav-components"));
    expect(screen.getByText("ComponentsPage")).toBeTruthy();

    fireEvent.click(screen.getByTestId("settings-nav-objects"));
    expect(screen.getByText("ObjectsPage")).toBeTruthy();

    fireEvent.click(screen.getByTestId("settings-nav-distillations"));
    expect(screen.getByText("DistillationsPage")).toBeTruthy();

    fireEvent.click(screen.getByTestId("settings-nav-usage"));
    expect(screen.getByText("UsagePage")).toBeTruthy();
  });

  it("keeps the settings navigation sidebar visible when configuring a runtime and returning back", () => {
    render(<SettingsPageContent />);

    fireEvent.click(screen.getByTestId("settings-nav-runtimes"));
    expect(screen.getByText("RuntimesPage")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "ConfigureZCode" }));
    expect(screen.getByText("RuntimeDetailPage:local-zcode")).toBeTruthy();
    expect(screen.getByTestId("settings-nav-language")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "EditRuntime" }));
    expect(screen.getByText("RuntimeEditPage:local-zcode")).toBeTruthy();
    expect(screen.getByTestId("settings-nav-language")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "BackToDetail" }));
    expect(screen.getByText("RuntimeDetailPage:local-zcode")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "BackToRuntimes" }));
    expect(screen.getByText("RuntimesPage")).toBeTruthy();
    expect(screen.getByTestId("settings-nav-runtimes")).toBeInTheDocument();
  });

  it("displays the user account at the bottom of the settings sidebar", async () => {
    const platform: PlatformCapabilities = {
      apiBaseUrl: "http://127.0.0.1:9433/api",
      copyText: async () => {},
      downloadBlob: () => {},
      localUsername: async () => "Ada",
      request: async () => new Response("{}"),
    };

    render(
      <PlatformProvider value={platform}>
        <SettingsPageContent />
      </PlatformProvider>,
    );

    const accountFooter = screen.getByTestId("settings-account-footer");
    expect(accountFooter).toBeInTheDocument();
    expect(await screen.findByText("Ada")).toBeInTheDocument();
  });
});
