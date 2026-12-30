import { useEffect, useState } from "react";
import { Code } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { z } from "zod/v4";
import { zodResolver } from "@hookform/resolvers/zod";
import { useOne, useUpdate } from "@refinedev/core";
import { Input } from "@repo/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@repo/ui/form";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/select";
import { DefaultAgentRuntimeSchema, type Settings } from "@repo/schemas";
import { PageHeader } from "../../../../components/PageHeader";
import { getRuntimeDisplayMeta } from "../../../AgentsPage/AgentFormDialog/runtimeDisplayMeta";
import { RuntimeIcon } from "../../../RuntimesPage/RuntimeIcon";
import { SaveButton } from "../../SaveButton";

const AGENT_RUNTIME_OPTIONS = DefaultAgentRuntimeSchema.options;

const SAVED_INDICATOR_MS = 2000;

const developerSchema = z.object({
  defaultAgentRuntime: DefaultAgentRuntimeSchema,
  defaultOutputPath: z.string(),
});

type DeveloperFormValues = z.infer<typeof developerSchema>;

export const DeveloperSection = () => {
  const { t } = useTranslation();
  const { result: settingsResult, query: settingsQuery } = useOne<Settings>({
    resource: "settings",
    id: "default",
  });
  const { mutate: updateSettings } = useUpdate();
  const [saved, setSaved] = useState(false);

  const form = useForm<DeveloperFormValues>({
    resolver: zodResolver(developerSchema),
    defaultValues: {
      defaultAgentRuntime: settingsResult?.defaultAgentRuntime ?? AGENT_RUNTIME_OPTIONS[0],
      defaultOutputPath: settingsResult?.defaultOutputPath ?? "",
    },
  });
  const savedRuntime = settingsResult?.defaultAgentRuntime;
  const savedOutputPath = settingsResult?.defaultOutputPath;

  useEffect(() => {
    if (!savedRuntime || savedOutputPath === undefined) return;
    form.reset({
      defaultAgentRuntime: savedRuntime,
      defaultOutputPath: savedOutputPath,
    });
  }, [form, savedOutputPath, savedRuntime]);

  const handleSubmit = (values: DeveloperFormValues) => {
    updateSettings(
      {
        resource: "settings",
        id: "default",
        values,
      },
      {
        onSuccess: () => {
          setSaved(true);
          setTimeout(() => setSaved(false), SAVED_INDICATOR_MS);
        },
      },
    );
  };

  if (settingsQuery.isLoading) return null;

  const handleFormSubmit = form.handleSubmit(handleSubmit);

  return (
    <Form {...form}>
      <form className="flex h-full flex-col overflow-hidden" onSubmit={handleFormSubmit}>
        <PageHeader
          actions={<SaveButton saved={saved} onSave={handleFormSubmit} />}
          icon={<Code className="size-[18px] text-muted-foreground" />}
          sub={t("settings.developerSection.description")}
          title={t("settings.developerSection.title")}
        />
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-7">
          <div className="space-y-5">
            <FormField
              control={form.control}
              name="defaultAgentRuntime"
              render={({ field }) => {
                const handleValueChange = (value: string | null) => {
                  if (value) field.onChange(value);
                };

                return (
                  <FormItem>
                    <FormLabel>{t("settings.defaults.runtime")}</FormLabel>
                    <FormControl>
                      <Select value={field.value} onValueChange={handleValueChange}>
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            <span className="flex min-w-0 items-center gap-2">
                              <RuntimeIcon
                                ariaHidden
                                className="size-4 shrink-0"
                                type={field.value}
                              />
                              <span className="truncate">
                                {getRuntimeDisplayMeta(field.value).label}
                              </span>
                            </span>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {AGENT_RUNTIME_OPTIONS.map((runtime) => (
                              <SelectItem key={runtime} value={runtime}>
                                <span className="flex min-w-0 items-center gap-2">
                                  <RuntimeIcon
                                    ariaHidden
                                    className="size-4 shrink-0"
                                    type={runtime}
                                  />
                                  <span className="truncate">
                                    {getRuntimeDisplayMeta(runtime).label}
                                  </span>
                                </span>
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                );
              }}
            />
            <FormField
              control={form.control}
              name="defaultOutputPath"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("settings.developerSection.defaultOutputPath")}</FormLabel>
                  <FormControl>
                    <Input placeholder="/home/user/projects/" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>
      </form>
    </Form>
  );
};
