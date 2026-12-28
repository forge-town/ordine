import { useWorkspaceFilters } from "../../../hooks/useWorkspace";
import { useNavigate } from "@tanstack/react-router";
import "@xyflow/react/dist/style.css";
import { useOne, useList } from "@refinedev/core";
import { useTranslation } from "react-i18next";
import type { Operation, PipelineData } from "@repo/schemas";
import { ResourceName } from "../../../constants";
import { type PipelineDetailPageContentProps } from "./nodePresentation";

export const usePipelineDetails = (props: PipelineDetailPageContentProps) => {
  const { pipelineId } = props;

  const { t } = useTranslation();

  const navigate = useNavigate();

  const { result: pipelineResult, query: pipelineQuery } = useOne<PipelineData>({
    resource: ResourceName.pipelines,
    id: pipelineId,
  });

  const { result: operationsResult, query: operationsQuery } = useList<Operation>({
    filters: useWorkspaceFilters(),
    resource: ResourceName.operations,
  });

  const pipeline = pipelineResult ?? null;

  const operations = operationsResult.data;

  return { t, navigate, pipelineQuery, operationsQuery, pipeline, operations };
};
