import { useEffect, useState, type ChangeEvent } from "react";
import { useList, useOne, useUpdate } from "@refinedev/core";
import { Eye, EyeOff, Sliders, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AgentRuntimeConfig, Settings } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
import { PageHeader } from "../../../../components/PageHeader";
import { ResourceName } from "../../../../constants";
import { toastStore } from "../../../../store/toastStore";
import { getRuntimeDisplayMeta } from "../../../AgentsPage/AgentFormDialog/runtimeDisplayMeta";
import { RuntimeIcon } from "../../../RuntimesPage/RuntimeIcon";

export const DefaultsSection = () => {
  const { t } = useTranslation();
  const { result: settings } = useOne<Settings>({
    id: "default",
    resource: ResourceName.settings,
  });
  const { result: runtimesResult } = useList<AgentRuntimeConfig>({
    resource: ResourceName.agentRuntimes,
  });
  const { mutate: updateSettings } = useUpdate();
  const [draft, setDraft] = useState<Partial<Settings>>({});
  const [keyShown, setKeyShown] = useState(false);

  useEffect(() => {
    if (settings) setDraft(settings);
  }, [settings]);

  const patch = (values: Partial<Settings>) => setDraft((state) => ({ ...state, ...values }));
  const detectedRuntimes = runtimesResult.data;
  const savedRuntime = draft.defaultAgentRuntime;
  const selectedRuntime = detectedRuntimes.find((runtime) => runtime.type === savedRuntime);
  const selectedRuntimeLabel =
    selectedRuntime?.name ?? (savedRuntime ? getRuntimeDisplayMeta(savedRuntime).label : null);
  const runtimeInvalid =
    Boolean(savedRuntime) &&
    detectedRuntimes.length > 0 &&
    !detectedRuntimes.some((runtime) => runtime.type === savedRuntime);
  const firstDetected = detectedRuntimes[0];
  const handleRuntimeChange = (value: string | null) => {
    if (value) patch({ defaultAgentRuntime: value as Settings["defaultAgentRuntime"] });
  };
  const handleApiKeyChange = (event: ChangeEvent<HTMLInputElement>) =>
    patch({ defaultApiKey: event.target.value });
  const handleOutputPathChange = (event: ChangeEvent<HTMLInputElement>) =>
    patch({ defaultOutputPath: event.target.value });
  const handleToggleKeyVisibility = () => setKeyShown((value) => !value);

  const handleFixRuntime = () => {
    if (!firstDetected) return;

    patch({ defaultAgentRuntime: firstDetected.type as Settings["defaultAgentRuntime"] });
    updateSettings(
      {
        errorNotification: false,
        id: "default",
        resource: ResourceName.settings,
        successNotification: false,
        values: { defaultAgentRuntime: firstDetected.type },
      },
      {
        onSuccess: () =>
          toastStore.getState().addToast({
            title: t("settings.defaults.runtimeFixed", { name: firstDetected.name }),
            type: "success",
          }),
      },
    );
  };

  const handleSave = () => {
    updateSettings(
      {
        errorNotification: false,
        id: "default",
        resource: ResourceName.settings,
        successNotification: false,
        values: {
          defaultAgentRuntime: draft.defaultAgentRuntime,
          defaultApiKey: draft.defaultApiKey,
          defaultOutputPath: draft.defaultOutputPath,
        },
      },
      {
        onError: () =>
          toastStore.getState().addToast({
            title: t("settings.defaults.saveFailed"),
            type: "error",
          }),
        onSuccess: () =>
          toastStore.getState().addToast({
            title: t("settings.defaults.saved"),
            type: "success",
          }),
      },
    );
  };

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="settings-defaults">
      <PageHeader
        actions={
          <Button data-testid="settings-defaults-save" size="sm" type="button" onClick={handleSave}>
            {t("settings.defaults.save")}
          </Button>
        }
        icon={<Sliders className="size-[18px] text-muted-foreground" />}
        sub={t("settings.defaults.description")}
        title={t("settings.defaults.title")}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-7">
        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label>{t("settings.defaults.runtime")}</Label>
            <Select value={draft.defaultAgentRuntime ?? ""} onValueChange={handleRuntimeChange}>
              <SelectTrigger className="w-full" data-testid="settings-default-runtime">
                <SelectValue>
                  {savedRuntime ? (
                    <span className="flex min-w-0 items-center gap-2">
                      <RuntimeIcon ariaHidden className="size-4 shrink-0" type={savedRuntime} />
                      <span className="truncate">{selectedRuntimeLabel}</span>
                    </span>
                  ) : (
                    "-"
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {detectedRuntimes.map((runtime) => (
                  <SelectItem key={runtime.id} value={runtime.type}>
                    <span className="flex min-w-0 items-center gap-2">
                      <RuntimeIcon ariaHidden className="size-4 shrink-0" type={runtime.type} />
                      <span className="truncate">{runtime.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {runtimeInvalid ? (
              <div
                className="flex items-center gap-2 rounded-md bg-destructive/10 px-2.5 py-2 text-xs text-destructive"
                data-testid="settings-runtime-invalid"
              >
                <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
                <span className="flex-1">
                  {t("settings.defaults.runtimeInvalid", {
                    value: selectedRuntimeLabel ?? savedRuntime,
                  })}
                </span>
                {firstDetected ? (
                  <Button
                    className="h-7 shrink-0 gap-1.5 rounded-md px-2 text-xs"
                    data-testid="settings-runtime-fix"
                    size="sm"
                    type="button"
                    variant="outline"
                    onClick={handleFixRuntime}
                  >
                    <RuntimeIcon
                      ariaHidden
                      className="size-3.5 shrink-0"
                      type={firstDetected.type}
                    />
                    {t("settings.defaults.runtimeFix", { name: firstDetected.name })}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settings-default-api-key">{t("settings.defaults.apiKey")}</Label>
            <div className="flex items-center gap-1.5">
              <Input
                className="font-mono"
                data-testid="settings-default-api-key"
                id="settings-default-api-key"
                type={keyShown ? "text" : "password"}
                value={draft.defaultApiKey ?? ""}
                onChange={handleApiKeyChange}
              />
              <Button
                aria-label={t("settings.defaults.toggleKey")}
                className="shrink-0"
                size="icon"
                type="button"
                variant="ghost"
                onClick={handleToggleKeyVisibility}
              >
                {keyShown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">{t("settings.defaults.apiKeyHint")}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settings-default-output">{t("settings.defaults.outputPath")}</Label>
            <Input
              className="font-mono"
              data-testid="settings-default-output"
              id="settings-default-output"
              value={draft.defaultOutputPath ?? ""}
              onChange={handleOutputPathChange}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
