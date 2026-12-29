import { render } from "../../../test/test-wrapper";
import type * as RefineCore from "@refinedev/core";
import i18n from "i18next";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OperationNodeData } from "@repo/schemas";
import { createCanvasPageStore, CanvasPageStoreContext, type PipelineNode } from "../_store";
import { OperationNode } from "./OperationNode";

vi.mock("@xyflow/react", () => ({
  Handle: ({ id, type }: { id?: string; type: string }) => (
    <div
      data-handleid={id}
      data-testid={type === "target" ? "op-target-handle" : "op-source-handle"}
    />
  ),
  Position: { Top: "top", Bottom: "bottom", Left: "left", Right: "right" },
  ReactFlowProvider: ({ children }: React.PropsWithChildren) => <>{children}</>,
  useNodeId: () => "operation-node",
  useUpdateNodeInternals: () => () => undefined,
}));

vi.mock("@refinedev/core", async (importOriginal) => ({
  ...(await importOriginal<typeof RefineCore>()),
  useCustom: () => ({ result: { data: [] }, query: { isLoading: false } }),
  useList: ({ resource }: { resource: string }) => {
    if (resource === "agentRuntimes") {
      return {
        result: {
          data: [
            {
              id: "runtime-claude",
              name: "Claude",
              type: "claude-code",
              connection: { mode: "local" },
            },
            { id: "runtime-codex", name: "Codex", type: "codex", connection: { mode: "local" } },
          ],
        },
      };
    }

    return {
      result: {
        data: [
          {
            id: "review-code",
            name: "Review Code",
            description: "Review code with an agent",
            acceptedObjectTypes: ["file", "project"],
            config: { executor: { type: "agent", agentMode: "skill", skillId: "review-code" } },
          },
        ],
      },
    };
  },
}));

const nodeId = "operation-node";

const baseData: OperationNodeData = {
  label: "Review Code",
  nodeType: "operation",
  operationId: "review-code",
  operationName: "Review Code",
  status: "idle",
  config: {},
  agentRuntime: "codex",
  loopEnabled: true,
  maxLoopCount: 3,
  loopConditionPrompt: "No blocking review findings remain.",
};

const renderOperationNode = (
  data: OperationNodeData = baseData,
  parentHandlers: {
    handleParentClick?: () => void;
    handleParentMouseDown?: () => void;
  } = {},
  selected = false,
) => {
  const node = {
    id: nodeId,
    type: "operation",
    position: { x: 0, y: 0 },
    data,
  } as PipelineNode;
  const store = createCanvasPageStore([node]);
  store.setState({ nodeCardMode: "expanded" });

  const wrapper = ({ children }: React.PropsWithChildren) => (
    <CanvasPageStoreContext.Provider value={store}>
      <div
        onClick={parentHandlers.handleParentClick}
        onMouseDown={parentHandlers.handleParentMouseDown}
      >
        {children}
      </div>
    </CanvasPageStoreContext.Provider>
  );

  render(<OperationNode data={data} id={nodeId} selected={selected} />, { wrapper });

  return store;
};

describe("OperationNode", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("zh");
  });

  it("renders localized embedded-control labels and accessible names", () => {
    renderOperationNode();

    expect(screen.getByText("运行时")).toBeInTheDocument();
    expect(screen.getByText("最大轮次")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "运行时" })).toHaveClass(
      "h-8",
      "w-full",
      "nodrag",
      "nopan",
    );
    expect(screen.getByRole("spinbutton", { name: "最大循环次数" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "循环验收条件" })).toBeInTheDocument();
  });

  it("renders the live run status instead of the persisted idle status", () => {
    const store = renderOperationNode();

    act(() => {
      store.getState().setNodeRunStatuses({ [nodeId]: "running" });
    });

    const runningLabel = screen.getByText("运行中");
    expect(runningLabel).toBeInTheDocument();
    expect(runningLabel.parentElement?.querySelector("svg")).not.toHaveClass("animate-spin");
    expect(screen.queryByText("待运行")).not.toBeInTheDocument();
  });

  it("keeps a compact card compact when the node is selected", () => {
    const store = createCanvasPageStore([
      {
        id: nodeId,
        type: "operation",
        position: { x: 0, y: 0 },
        data: baseData,
      } as PipelineNode,
    ]);
    store.setState({ nodeCardMode: "compact" });

    render(<OperationNode selected data={baseData} id={nodeId} />, {
      wrapper: ({ children }) => (
        <CanvasPageStoreContext.Provider value={store}>{children}</CanvasPageStoreContext.Provider>
      ),
    });

    expect(screen.getByTestId("canvas-v2-node-shell-root")).toHaveAttribute(
      "data-card-mode",
      "compact",
    );
    expect(screen.queryByText("运行时")).not.toBeInTheDocument();
  });

  it("updates runtime selection without bubbling canvas interactions", async () => {
    const user = userEvent.setup();
    const parentClick = vi.fn();
    const parentMouseDown = vi.fn();
    const store = renderOperationNode(baseData, {
      handleParentClick: parentClick,
      handleParentMouseDown: parentMouseDown,
    });

    await user.click(screen.getByRole("combobox", { name: "运行时" }));

    expect(parentClick).not.toHaveBeenCalled();
    expect(parentMouseDown).not.toHaveBeenCalled();

    await user.click(await screen.findByRole("option", { name: "Claude" }));

    await waitFor(() => {
      expect(store.getState().nodes[0]?.data).toMatchObject({
        agentId: undefined,
        agentRuntime: undefined,
        executionOverrides: { runtimeConfigId: "runtime-claude" },
      });
    });
    expect(parentClick).not.toHaveBeenCalled();
  });

  it("shows legacy persona selection as requiring explicit runtime reselection", async () => {
    const user = userEvent.setup();
    const staleData: OperationNodeData = { ...baseData, agentId: "agent-hermes" };
    const store = renderOperationNode(staleData);

    const trigger = screen.getByRole("combobox", { name: "运行时" });
    expect(trigger).toHaveTextContent("请重新选择运行时");
    expect(store.getState().nodes[0]?.data).toMatchObject({ agentId: "agent-hermes" });

    await user.click(trigger);

    const hermesOption = await screen.findByRole("option", { name: /请重新选择运行时/ });
    expect(hermesOption).toHaveAttribute("aria-disabled", "true");

    await user.click(await screen.findByRole("option", { name: "Claude" }));

    await waitFor(() => {
      expect(store.getState().nodes[0]?.data).toMatchObject({
        agentId: undefined,
        executionOverrides: { runtimeConfigId: "runtime-claude" },
      });
    });
  });

  it("lists saved runtime configurations rather than Agent personas", async () => {
    const user = userEvent.setup();
    renderOperationNode();

    await user.click(screen.getByRole("combobox", { name: "运行时" }));

    expect(await screen.findByRole("option", { name: "Claude" })).toBeInTheDocument();
    expect(await screen.findByRole("option", { name: "Codex" })).toBeInTheDocument();
  });

  it("updates loop settings without bubbling canvas interactions", async () => {
    const user = userEvent.setup();
    const parentClick = vi.fn();
    const parentMouseDown = vi.fn();
    const store = renderOperationNode(baseData, {
      handleParentClick: parentClick,
      handleParentMouseDown: parentMouseDown,
    });

    await user.click(screen.getByRole("button", { name: "循环已开启" }));

    await waitFor(() => {
      expect(store.getState().nodes[0]?.data).toMatchObject({
        loopEnabled: false,
      });
    });
    expect(parentClick).not.toHaveBeenCalled();
    expect(parentMouseDown).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole("spinbutton", { name: "最大循环次数" }), {
      target: { value: "5" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "循环验收条件" }), {
      target: { value: "Ship it" },
    });

    await waitFor(() => {
      expect(store.getState().nodes[0]?.data).toMatchObject({
        maxLoopCount: 5,
        loopConditionPrompt: "Ship it",
      });
    });
    expect(parentClick).not.toHaveBeenCalled();
  });

  it("renders default input and output ports when operation omits declared ports", () => {
    renderOperationNode();

    expect(screen.getByTestId("op-target-handle")).toHaveAttribute("data-handleid", "input:input");
    expect(screen.getByTestId("op-source-handle")).toHaveAttribute(
      "data-handleid",
      "output:output",
    );
  });
});
