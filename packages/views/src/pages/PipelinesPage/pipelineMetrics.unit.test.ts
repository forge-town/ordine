import { describe, expect, it } from "vitest";
import type { PipelineAsset, PipelineData, Routine } from "@repo/schemas";
import { buildPipelineMetrics, filterPipelines } from "./pipelineMetrics";

describe("buildPipelineMetrics", () => {
  it("aggregates only top-level pipeline runs and enabled routines", () => {
    const base = { pipelineId: "pipeline-1", startedAt: new Date(0).toISOString() };
    const jobs = [
      { ...base, state: "succeeded", finishedAt: new Date(1000).toISOString() },
      { ...base, state: "failed", finishedAt: new Date(3000).toISOString() },
      { ...base, state: "running", finishedAt: null },
      {
        ...base,
        state: "succeeded",
        sourceOperationId: "op",
        finishedAt: new Date(20_000).toISOString(),
      },
    ] satisfies Parameters<typeof buildPipelineMetrics>[1];

    const result = buildPipelineMetrics(
      ["pipeline-1"],
      jobs,
      [{ pipelineId: "pipeline-1" } as PipelineAsset],
      [
        { pipelineId: "pipeline-1", enabled: false } as Routine,
        { pipelineId: "pipeline-1", enabled: true } as Routine,
      ],
    ).get("pipeline-1");

    expect(result).toEqual({
      totalRuns: 3,
      successRate: 0.5,
      avgDurationMs: 2000,
      isSavedSkill: true,
      isScheduled: true,
    });
  });

  it("uses null for metrics without terminal or completed runs", () => {
    expect(buildPipelineMetrics(["pipeline-1"], [], [], []).get("pipeline-1")).toEqual({
      totalRuns: 0,
      successRate: null,
      avgDurationMs: null,
      isSavedSkill: false,
      isScheduled: false,
    });
  });

  it("combines workspace, text, tag, and category filters", () => {
    const assignedPipeline = {
      id: "pipeline-1",
      name: "Release",
      description: "Publish artifacts",
      tags: ["shipping"],
      workspaceId: "workspace-1",
      status: "draft",
    } as PipelineData;
    const defaultPipeline = {
      ...assignedPipeline,
      id: "pipeline-2",
      name: "Default release",
      workspaceId: "default",
    } as PipelineData;
    const pipelines = [assignedPipeline, defaultPipeline];
    const metricsByPipeline = buildPipelineMetrics(
      pipelines.map((pipeline) => pipeline.id),
      [],
      [],
      [],
    );

    expect(
      filterPipelines({
        pipelines,
        metricsByPipeline,
        search: "publish",
        selectedTags: ["shipping"],
        currentWorkspaceId: "workspace-1",
        activeFilter: "drafts",
      }),
    ).toEqual([assignedPipeline]);
    expect(
      filterPipelines({
        pipelines,
        metricsByPipeline,
        search: "",
        selectedTags: [],
        currentWorkspaceId: "workspace-2",
        activeFilter: "all",
      }),
    ).toEqual([]);
    expect(
      filterPipelines({
        pipelines,
        metricsByPipeline,
        search: "",
        selectedTags: [],
        currentWorkspaceId: "default",
        activeFilter: "all",
      }),
    ).toEqual([defaultPipeline]);
  });
});
