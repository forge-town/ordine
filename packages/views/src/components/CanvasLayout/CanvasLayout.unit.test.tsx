import { render, screen, act } from "@testing-library/react";
import { describe, expect, it, beforeEach } from "vitest";
import { CanvasLayout } from "./CanvasLayout";
import { toastStore } from "../../store/toastStore";

describe("CanvasLayout", () => {
  beforeEach(() => {
    toastStore.setState({ toasts: [] });
  });

  it("renders children", () => {
    render(
      <CanvasLayout>
        <div data-testid="child">content</div>
      </CanvasLayout>,
    );
    expect(screen.getByTestId("child")).toBeInTheDocument();
  });

  it("renders toast notifications added to the store via Base UI Toast", () => {
    render(
      <CanvasLayout>
        <div />
      </CanvasLayout>,
    );

    act(() => {
      toastStore.getState().addToast({
        type: "success",
        title: "保存成功",
        description: "Pipeline 已保存",
      });
    });

    expect(screen.getByText("保存成功")).toBeInTheDocument();
    expect(screen.getByText("Pipeline 已保存")).toBeInTheDocument();
  });

  it("renders error toast notifications via Base UI Toast", () => {
    render(
      <CanvasLayout>
        <div />
      </CanvasLayout>,
    );

    act(() => {
      toastStore.getState().addToast({
        type: "error",
        title: "保存失败",
        description: "请稍后重试",
      });
    });

    expect(screen.getByText("保存失败")).toBeInTheDocument();
    expect(screen.getByText("请稍后重试")).toBeInTheDocument();
  });
});
