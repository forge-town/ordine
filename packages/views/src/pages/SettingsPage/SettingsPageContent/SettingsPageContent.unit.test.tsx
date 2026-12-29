import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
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
vi.mock("../../ConversationsPage", () => ({
  ConversationsPage: () => <div>ConversationsPage</div>,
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
vi.mock("../../RuntimesPage", () => ({
  RuntimesPage: () => <div>RuntimesPage</div>,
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
  AutonomySection: () => <div>AutonomySection</div>,
  DefaultsSection: () => <div>DefaultsSection</div>,
  DeveloperSection: () => <div>DeveloperSection</div>,
  LanguageSection: () => <div>LanguageSection</div>,
  NotificationsSection: () => <div>NotificationsSection</div>,
  WorkspaceSection: () => <div>WorkspaceSection</div>,
}));

describe("SettingsPageContent", () => {
  it("renders settings header", () => {
    render(<SettingsPageContent />);
    expect(screen.getByText("设置")).toBeTruthy();
    expect(
      screen.queryByText("配置工作区默认项、自主性、通知与本地开发环境。"),
    ).not.toBeInTheDocument();
  });

  it("renders navigation sidebar items", () => {
    render(<SettingsPageContent />);
    expect(screen.getByText("语言与地区")).toBeTruthy();
    expect(screen.getByText("通知")).toBeTruthy();
    expect(screen.getByText("默认项")).toBeTruthy();
    expect(screen.getByRole("button", { name: "工作区" })).toBeTruthy();
  });

  it("renders LanguageSection by default", () => {
    render(<SettingsPageContent />);
    expect(screen.getByText("LanguageSection")).toBeTruthy();
  });

  it("switches sections from the navigation including pipelines, jobs, agents, and resource settings", () => {
    render(<SettingsPageContent />);
    fireEvent.click(screen.getByTestId("settings-nav-pipelines"));
    expect(screen.getByText("PipelinesPage")).toBeTruthy();

    fireEvent.click(screen.getByTestId("settings-nav-jobs"));
    expect(screen.getByText("JobsPage")).toBeTruthy();

    fireEvent.click(screen.getByTestId("settings-nav-schedule"));
    expect(screen.getByText("SchedulePage")).toBeTruthy();

    fireEvent.click(screen.getByTestId("settings-nav-conversations"));
    expect(screen.getByText("ConversationsPage")).toBeTruthy();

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
});
