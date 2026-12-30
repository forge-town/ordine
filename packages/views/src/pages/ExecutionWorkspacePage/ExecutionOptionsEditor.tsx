import { useTranslation } from "react-i18next";
import type { ExecutionOverrides } from "@repo/schemas";
import { RuntimeIcon } from "../RuntimesPage/RuntimeIcon";
import { useWorkspaceData } from "./useWorkspaceData";
import { ChoiceField } from "./ChoiceField";
import { TextField } from "./TextField";
export const ExecutionOptionsEditor = ({
  value,
  onChange,
  node = false,
  agent = true,
}: {
  value: ExecutionOverrides;
  onChange: (value: ExecutionOverrides) => void;
  node?: boolean;
  agent?: boolean;
}) => {
  const { t } = useTranslation();

  const { runtimes } = useWorkspaceData();
  const runtime = runtimes.result.data.find(
    (entry) => entry.config.id === value.runtimeConfigId,
  )?.config;
  const models = runtime?.connection.mode === "local" ? (runtime.connection.models ?? []) : [];
  const model = models.find((entry) => entry.id === value.model);
  const change = (key: keyof ExecutionOverrides, next: string | number | undefined) =>
    onChange({ ...value, [key]: next });
  const timeouts = [
    {
      key: "firstOutputTimeoutMs",
      label: t("executionUi.firstOutputTimeoutMs"),
      hint: t("executionUi.0DisablesItLeaveBlankToInherit"),
    },
    { key: "inactivityTimeoutMs", label: t("executionUi.idleTimeoutMs") },
    ...(node
      ? []
      : [
          { key: "activeRunTimeoutMs", label: t("executionUi.jobActivityBudgetMs") },
          { key: "waitingTimeoutMs", label: t("executionUi.waitBudgetMs") },
        ]),
  ];
  const handleRuntimeChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> = (
    runtimeConfigId,
  ) =>
    onChange({
      ...value,
      runtimeConfigId: runtimeConfigId === "inherit" ? undefined : runtimeConfigId,
      model: undefined,
      reasoningEffort: undefined,
      speed: undefined,
    });
  const handleModelChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> = (
    model,
  ) =>
    onChange({
      ...value,
      model: model === "inherit" ? undefined : model,
      reasoningEffort: undefined,
      speed: undefined,
    });
  const handleReasoningChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> = (
    value,
  ) => change("reasoningEffort", value === "inherit" ? undefined : value);
  const handleSpeedChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> = (
    value,
  ) => change("speed", value === "inherit" ? undefined : value);

  return (
    <div className="space-y-3">
      {agent && (
        <div className="grid gap-3 sm:grid-cols-2">
          <ChoiceField
            label={t("executionUi.runtime")}
            options={[
              { value: "inherit", label: t("executionUi.inheritDefaults") },
              ...runtimes.result.data.map((entry) => ({
                value: entry.config.id,
                label: `${entry.config.name} · r${entry.revision}`,
                icon: (
                  <RuntimeIcon ariaHidden className="size-3.5 shrink-0" type={entry.config.type} />
                ),
                disabled:
                  entry.config.connection.mode !== "local" ||
                  entry.config.compatibility?.supportLevel === "unsupported",
              })),
            ]}
            value={value.runtimeConfigId ?? "inherit"}
            onChange={handleRuntimeChange}
          />
          <ChoiceField
            disabled={Boolean(runtime) && models.length === 0}
            hint={
              runtime && models.length === 0
                ? t("executionUi.modelCapabilitiesUnknownOnlyDiscoveredModelsAre")
                : undefined
            }
            label={t("executionUi.model")}
            options={[
              { value: "inherit", label: t("executionUi.inheritDefaultModel") },
              ...models.map((entry) => ({ value: entry.id, label: entry.displayName })),
            ]}
            value={value.model ?? "inherit"}
            onChange={handleModelChange}
          />
          <ChoiceField
            disabled={!model?.reasoningEfforts?.length}
            label={t("executionUi.reasoningEffort")}
            options={[
              { value: "inherit", label: t("executionUi.inherit") },
              ...(model?.reasoningEfforts?.map((item) => ({
                value: item.value,
                label: item.label ?? item.value,
              })) ?? []),
            ]}
            value={value.reasoningEffort ?? "inherit"}
            onChange={handleReasoningChange}
          />
          <ChoiceField
            disabled={!model?.speeds?.length}
            label={t("executionUi.speed")}
            options={[
              { value: "inherit", label: t("executionUi.inherit") },
              ...(model?.speeds?.map((item) => ({
                value: item.value,
                label: item.label ?? item.value,
              })) ?? []),
            ]}
            value={value.speed ?? "inherit"}
            onChange={handleSpeedChange}
          />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {timeouts.map((field) => {
          const handleOptionChange: NonNullable<
            React.ComponentProps<typeof TextField>["onChange"]
          > = (next) =>
            change(field.key as keyof ExecutionOverrides, next === "" ? undefined : Number(next));

          return (
            <TextField
              key={field.key}
              hint={field.hint ?? t("executionUi.leaveBlankToInheritOrEnterA")}
              label={field.label}
              type="number"
              value={value[field.key as keyof ExecutionOverrides] ?? ""}
              onChange={handleOptionChange}
            />
          );
        })}
      </div>
    </div>
  );
};
