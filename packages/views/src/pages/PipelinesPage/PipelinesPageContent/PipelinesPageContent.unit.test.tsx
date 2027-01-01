import type * as RefineModule from "@refinedev/core";
import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PipelineData } from "@repo/schemas";
import { render } from "../../../test/test-wrapper";
import { sidebarStore } from "../../../store/sidebarStore";
import { PipelinesPageStoreProvider } from "../_store";
import { PipelinesPageContent } from "./PipelinesPageContent";

const samplePipelines: PipelineData[] = [
  {
    id: "pipeline-gutenberg-competitor-to-brief",
    name: "竞品到拍摄 Brief",
    description: "输入竞品短视频目录与本品知识库，产出单文件 HTML 拍摄建议",
    sharedContext: "",
    tags: ["Gutenberg", "封装应用", "3技能编排"],
    createdAt: new Date("2026-12-29T00:00:00Z"),
    updatedAt: new Date("2026-12-29T06:00:00Z"),
    timeoutMs: null,
    workspaceId: "default",
    status: "ready",
    version: 1,
    nodes: [],
    edges: [],
  },
];

const mockedState: {
  pipelines: PipelineData[] | undefined;
  isLoading: boolean;
  isPending: boolean;
  isError: boolean;
  refetch: ReturnType<typeof vi.fn>;
} = {
  pipelines: samplePipelines,
  isLoading: false,
  isPending: false,
  isError: false,
  refetch: vi.fn(),
};

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
    i18n: { language: "zh-CN" },
  }),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: React.PropsWithChildren<{ to: string }>) => <a href={to}>{children}</a>,
  useHydrated: () => true,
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
        return {
          result: { data: mockedState.pipelines },
          query: {
            isLoading: mockedState.isLoading,
            isPending: mockedState.isPending,
            isError: mockedState.isError,
            refetch: mockedState.refetch,
          },
        };
      }

      return {
        result: { data: [] },
        query: { isLoading: false, isPending: false, isError: false },
      };
    },
  };
});

vi.mock("../../CanvasPage/utils/useSelectableLocalRuntimes", () => ({
  useSelectableLocalRuntimes: () => [],
}));

describe("PipelinesPageContent", () => {
  afterEach(() => {
    mockedState.pipelines = samplePipelines;
    mockedState.isLoading = false;
    mockedState.isPending = false;
    mockedState.isError = false;
    mockedState.refetch.mockReset();
    sidebarStore.getState().setCurrentWorkspaceId("default");
  });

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

  it("shows remote workspace pipelines using the effective remoteWorkspaceId instead of the local binding id", () => {
    const draftPipeline: PipelineData = {
      ...samplePipelines[0]!,
      id: "pipeline-ppt-copy-check",
      name: "PPT 文案检查",
      status: "draft",
      workspaceId: "default",
    };
    mockedState.pipelines = [
      draftPipeline,
      { ...samplePipelines[0]!, status: "draft", workspaceId: "default" },
    ];

    sidebarStore.getState().setActiveRemoteWorkspace({
      id: "remote_0efd867a-test",
      name: "Hello Mac Mini",
      remoteUrl: "https://relay.ordine.ai/nodes/hellomac-mini",
      apiKeyPrefix: "ord_",
      apiKeyLastFour: "1234",
      remoteWorkspaceId: "default",
      remoteWorkspaceName: "Default",
      remoteInstanceId: "hellomac-mini",
      createdAt: "2026-12-30T00:00:00Z",
      updatedAt: "2026-12-30T00:00:00Z",
    });

    render(
      <PipelinesPageStoreProvider>
        <PipelinesPageContent />
      </PipelinesPageStoreProvider>,
    );

    expect(screen.queryByText("common.noResults")).not.toBeInTheDocument();
    expect(screen.getByText("PPT 文案检查")).toBeInTheDocument();
    expect(screen.getByText("竞品到拍摄 Brief")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /pipelines\.filters\.drafts/i }));
    expect(screen.getByText("PPT 文案检查")).toBeInTheDocument();
    expect(screen.getByText("竞品到拍摄 Brief")).toBeInTheDocument();
  });

  it("renders immediate loading skeleton when pending without data and retry card on error", () => {
    mockedState.pipelines = undefined;
    mockedState.isPending = true;
    const { rerender } = render(
      <PipelinesPageStoreProvider>
        <PipelinesPageContent />
      </PipelinesPageStoreProvider>,
    );

    const loading = screen.getByTestId("page-loading-state");
    expect(loading).toHaveAttribute("data-delay", "none");

    mockedState.isPending = false;
    mockedState.isError = true;
    rerender(
      <PipelinesPageStoreProvider>
        <PipelinesPageContent />
      </PipelinesPageStoreProvider>,
    );

    const retry = screen.getByTestId("pipelines-retry-button");
    fireEvent.click(retry);
    expect(mockedState.refetch).toHaveBeenCalledOnce();
  });
});
