import { useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod/v4";
import { Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useUpdate } from "@refinedev/core";
import { Button } from "@repo/ui/button";
import { surfaceCardVariants } from "@repo/ui/card";
import { Input } from "@repo/ui/input";
import { cn } from "@repo/ui/lib/utils";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/select";
import { Separator } from "@repo/ui/separator";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@repo/ui/form";
import {
  AgentRuntimeSchema,
  AgentRuntimeConfigSchema,
  type AgentRuntimeConfig,
  type LocalExecutionCapabilities,
} from "@repo/schemas";
import { PageHeader } from "../../../components/PageHeader";
import { ResultAsync } from "neverthrow";
import { ResourceName } from "../../../constants";
import { RuntimeIcon } from "../../../pages/RuntimesPage/RuntimeIcon";
import { RuntimeCapabilitiesCard } from "../../RuntimeDetailPage/RuntimeCapabilitiesCard";
import { RuntimeEnvCard } from "../../RuntimeDetailPage/RuntimeEnvCard";

const AGENT_TYPE_OPTIONS = AgentRuntimeSchema.options;
const CONNECTION_MODES = ["local", "ssh"] as const;

const s = "runtimes";

const editFormSchema = AgentRuntimeConfigSchema;
type EditFormInput = z.input<typeof editFormSchema>;
type EditFormValues = z.output<typeof editFormSchema>;

export interface RuntimeEditFormProps {
  runtime: AgentRuntimeConfig;
  onBack?: () => void;
  onSaved?: () => void;
}

export const RuntimeEditForm = ({
  runtime,
  onBack: handleBack,
  onSaved: handleSaved,
}: RuntimeEditFormProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const runtimeId = runtime.id;
  const { mutateAsync: update } = useUpdate<AgentRuntimeConfig>({
    mutationOptions: { retry: false },
  });
  const form = useForm<EditFormInput, unknown, EditFormValues>({
    resolver: zodResolver(editFormSchema),
    defaultValues: runtime,
  });
  const connectionMode = form.watch("connection.mode");
  const runtimeType = form.watch("type");
  const localCapabilities = form.watch("connection.capabilities") as
    | LocalExecutionCapabilities
    | undefined;
  const localEnv = form.watch("connection.env") as Record<string, string> | undefined;
  const handleCapabilitiesChange = useCallback(
    (next: LocalExecutionCapabilities) => {
      const currentConnection = form.getValues("connection");
      if (currentConnection.mode !== "local") return;
      form.setValue(
        "connection",
        { ...currentConnection, capabilities: next },
        { shouldDirty: true },
      );
    },
    [form],
  );
  const handleEnvChange = useCallback(
    (next: Record<string, string>) => {
      const currentConnection = form.getValues("connection");
      if (currentConnection.mode !== "local") return;
      form.setValue("connection", { ...currentConnection, env: next }, { shouldDirty: true });
    },
    [form],
  );
  const handleFormSubmit = form.handleSubmit(async ({ name, type, connection }) => {
    const result = await ResultAsync.fromPromise(
      update({
        resource: ResourceName.agentRuntimes,
        id: runtimeId,
        values: { name, type, connection },
      }),
      (reason) =>
        reason instanceof Error ? reason.message : t("executionUi.workspaceActionFailed"),
    );
    if (result.isErr()) {
      form.setError("root", { message: result.error });

      return;
    }

    if (handleSaved) {
      handleSaved();

      return;
    }
    await navigate({ to: "/runtimes/$runtimeId", params: { runtimeId } });
  });

  const handleConnectionModeChange = useCallback(
    (mode: string | null) => {
      if (!mode) return;
      if (mode === "local") {
        form.setValue("connection", { mode: "local" }, { shouldDirty: true });
      } else {
        form.setValue("connection", { mode: "ssh", host: "", user: "" }, { shouldDirty: true });
      }
    },
    [form],
  );

  const detailBackTo = handleBack ? undefined : `/runtimes/${runtimeId}`;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={
          <div className="flex items-center gap-2">
            <Button
              disabled={!form.formState.isDirty || form.formState.isSubmitting}
              size="sm"
              onClick={handleFormSubmit}
            >
              <Save className="mr-1.5 h-3.5 w-3.5" />
              {t(`${s}.save`)}
            </Button>
          </div>
        }
        backTo={detailBackTo}
        icon={<RuntimeIcon className="h-4 w-4" type={runtime.type} />}
        title={`${t(`${s}.edit`)} — ${runtime.name || t(`${s}.unnamed`)}`}
        onBack={handleBack}
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
        <div className={cn(surfaceCardVariants(), "mx-auto max-w-3xl p-4 sm:p-5")}>
          <Form {...form}>
            <form className="space-y-5" onSubmit={handleFormSubmit}>
              {form.formState.errors.root?.message && (
                <p className="text-sm text-destructive" role="alert">
                  {form.formState.errors.root.message}
                </p>
              )}
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t(`${s}.name`)}</FormLabel>
                    <FormControl>
                      <Input placeholder={t(`${s}.namePlaceholder`)} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => {
                    const handleTypeChange = (value: string | null) => {
                      if (value) field.onChange(value);
                    };

                    return (
                      <FormItem>
                        <FormLabel>{t(`${s}.type`)}</FormLabel>
                        <Select value={field.value} onValueChange={handleTypeChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectGroup>
                              {AGENT_TYPE_OPTIONS.map((opt) => (
                                <SelectItem key={opt} value={opt}>
                                  {opt}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                <FormField
                  control={form.control}
                  name="connection.mode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t(`${s}.connectionMode`)}</FormLabel>
                      <Select value={field.value} onValueChange={handleConnectionModeChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectGroup>
                            {CONNECTION_MODES.map((m) => (
                              <SelectItem key={m} value={m}>
                                {t(`${s}.${m}`)}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {connectionMode === "local" && (
                <>
                  <Separator />
                  <RuntimeEnvCard
                    runtimeType={runtimeType}
                    showSaveButton={false}
                    value={localEnv}
                    onChange={handleEnvChange}
                  />
                  <Separator />
                  <RuntimeCapabilitiesCard
                    runtimeType={runtimeType}
                    value={localCapabilities}
                    onChange={handleCapabilitiesChange}
                  />
                </>
              )}

              {connectionMode === "ssh" && (
                <>
                  <Separator />
                  <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    {t(`${s}.sshConfig`)}
                  </h3>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="connection.host"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t(`${s}.host`)}</FormLabel>
                          <FormControl>
                            <Input placeholder={t(`${s}.hostPlaceholder`)} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="connection.user"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t(`${s}.user`)}</FormLabel>
                          <FormControl>
                            <Input placeholder={t(`${s}.userPlaceholder`)} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="connection.port"
                      render={({ field }) => {
                        const handlePortChange = (e: React.ChangeEvent<HTMLInputElement>) => {
                          field.onChange(e.target.value ? Number(e.target.value) : undefined);
                        };

                        return (
                          <FormItem>
                            <FormLabel>{t(`${s}.port`)}</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="22"
                                type="number"
                                value={field.value ?? ""}
                                onChange={handlePortChange}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        );
                      }}
                    />
                    <FormField
                      control={form.control}
                      name="connection.keyPath"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t(`${s}.keyPath`)}</FormLabel>
                          <FormControl>
                            <Input
                              placeholder={t(`${s}.keyPathPlaceholder`)}
                              {...field}
                              value={field.value ?? ""}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </>
              )}
            </form>
          </Form>
        </div>
      </div>
    </div>
  );
};
