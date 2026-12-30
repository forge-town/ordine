import type * as RefineModule from "@refinedev/core";
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PipelineData } from "@repo/schemas";
import { render } from "../../../test/test-wrapper";
import { sidebarStore } from "../../../store/sidebarStore";
import { PipelinesPageStoreProvider } from "../_store";
import { PipelinesPageContent } from "./PipelinesPageContent";

const samplePipeline: PipelineData = {
  id: "pipeline-gutenberg-competitor-to-brief",
  name: "竞品到拍摄 Brief",
  description: "输入竞品短视频目录与本品知识库，产出单文件 HTML 拍摄建议",
  sharedContext: "",
  tags: ["Gutenberg", "封装应用", "3技能编排"],
  createdAt: new Date("2026-12-29T00:00:00Z"),
  updatedAt: new Date("2026-12-29T06:00:00Z"),
  timeoutMs: null,
  workspaceId: sidebarStore.getState().currentWorkspaceId,
  status: "ready",
  version: 1,
  nodes: [],
  edges: [],
};

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
    i18n: { language: "zh-CN" },
  }),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: React.PropsWithChildren<{ to: string }>) => <a href={to}>{children}</a>,
  useNavigate: () => vi.fn(),
}));

vi.mock("@refinedev/core", async (importOriginal) => {
  const original = await importOriginal<typeof RefineModule>();

  return {
    ...original,
    useCreate: () => ({ mutateAsync: vi.fn() }),
    useCustomMutation: () => ({ mutateAsync: vi.fn() }),
    useDelete: () => ({ mutate: vi.fn() }),
    useList: ({ resource }: { resource: string }) => {
      if (resource === "pipelines") {
        return { result: { data: [samplePipeline] }, query: { isLoading: false, isError: false } };
      }

      return { result: { data: [] }, query: { isLoading: false, isError: false } };
    },
  };
});

vi.mock("../../CanvasPage/utils/useSelectableLocalRuntimes", () => ({
  useSelectableLocalRuntimes: () => [],
}));

describe("PipelinesPageContent", () => {
  it("hides the unused tag chip bar and switches cleanly between table and card views", () => {
    render(
      <PipelinesPageStoreProvider>
        <PipelinesPageContent />
      </PipelinesPageStoreProvider>,
    );

    expect(screen.queryByText("#Gutenberg")).not.toBeInTheDocument();
    expect(screen.queryByText("#封装应用")).not.toBeInTheDocument();
    expect(screen.queryByText("#3技能编排")).not.toBeInTheDocument();

    expect(screen.getByTestId("pipelines-table")).toBeInTheDocument();
    expect(screen.getByTestId("pipelines-view-toggle")).toBeInTheDocument();
    expect(screen.getByText("竞品到拍摄 Brief")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("pipelines-view-card"));
    expect(screen.queryByTestId("pipelines-table")).not.toBeInTheDocument();
    expect(screen.getByTestId("pipeline-card-play")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("pipelines-view-table"));
    expect(screen.getByTestId("pipelines-table")).toBeInTheDocument();
  });
});
