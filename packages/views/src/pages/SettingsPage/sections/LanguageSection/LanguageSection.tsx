import { resolveInitialLanguage } from "../../../../lib/i18n";
import { Globe } from "lucide-react";
import { useEffect } from "react";
import { toastStore } from "../../../../store/toastStore";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { z } from "zod/v4";
import { zodResolver } from "@hookform/resolvers/zod";
import { useStore } from "zustand";
import { PageHeader } from "../../../../components/PageHeader";
import { useSettingsPageStore } from "../../_store";
import { useThemeStore, type ThemePreference } from "../../../../store/themeStore";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@repo/ui/form";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/tabs";
import { SaveButton } from "../../SaveButton";

const LANGUAGE_OPTIONS = [
  { value: "zh-CN", label: "简体中文" },
  { value: "en-US", label: "English (US)" },
];

const SAVED_INDICATOR_MS = 2000;

const languageSchema = z.object({
  language: z.string(),
  timezone: z.string(),
});

type LanguageFormValues = z.infer<typeof languageSchema>;

const THEME_OPTIONS: ThemePreference[] = ["light", "dark", "system"];

export const LanguageSection = () => {
  const { i18n, t } = useTranslation();
  const timezoneOptions = [
    { value: "Asia/Shanghai", label: t("executionUi.asiaShanghaiUtc8") },
    { value: "UTC", label: "UTC" },
    { value: "America/New_York", label: t("executionUi.americaNewYorkUtc5") },
  ];
  const themeStore = useThemeStore();
  const themePreference = useStore(themeStore, (state) => state.preference);
  const setThemePreference = useStore(themeStore, (state) => state.setPreference);
  const store = useSettingsPageStore();
  const values = useStore(store, (s) => s.language);
  const updateSection = useStore(store, (s) => s.updateSection);
  const save = useStore(store, (s) => s.save);
  const saved = useStore(store, (s) => s.saved);
  const resetSaved = useStore(store, (s) => s.resetSaved);
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(resetSaved, SAVED_INDICATOR_MS);

    return () => clearTimeout(timer);
  }, [saved, resetSaved]);

  const form = useForm<LanguageFormValues>({
    resolver: zodResolver(languageSchema),
    defaultValues: {
      language:
        resolveInitialLanguage(i18n.resolvedLanguage || i18n.language) === "en" ? "en-US" : "zh-CN",
      timezone: values.timezone,
    },
  });

  const persist = (patch: Partial<LanguageFormValues>) => {
    updateSection("language", patch);
    save();
    if (store.getState().saved) return true;
    toastStore.getState().addToast({ title: t("settings.storageFailed"), type: "error" });

    return false;
  };

  const handleSubmit = (formValues: LanguageFormValues) => {
    if (persist(formValues)) form.reset(formValues);
  };
  const handleThemeChange = (next: string | null) => {
    if (next === "light" || next === "dark" || next === "system") {
      setThemePreference(next);
    }
  };

  const handleFormSubmit = form.handleSubmit(handleSubmit);

  return (
    <Form {...form}>
      <form className="flex h-full flex-col overflow-hidden" onSubmit={handleFormSubmit}>
        <PageHeader
          actions={
            <SaveButton saved={saved && !form.formState.isDirty} onSave={handleFormSubmit} />
          }
          icon={<Globe className="size-[18px] text-muted-foreground" />}
          sub={t("settings.languageDescription", {
            defaultValue: "配置界面语言、外观主题与默认时区。",
          })}
          title={t("settings.sections.language")}
        />
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-7">
          <div className="space-y-5">
            <FormField
              control={form.control}
              name="language"
              render={({ field }) => {
                const handleValueChange = (value: string | null) => {
                  if (!value || value === field.value) return;
                  field.onChange(value);
                  void i18n.changeLanguage(resolveInitialLanguage(value));
                  if (persist({ language: value }))
                    form.resetField("language", { defaultValue: value });
                };

                return (
                  <FormItem>
                    <FormLabel>{t("settings.language")}</FormLabel>
                    <FormControl>
                      <Select
                        items={LANGUAGE_OPTIONS}
                        value={field.value}
                        onValueChange={handleValueChange}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {LANGUAGE_OPTIONS.map(({ value, label }) => (
                              <SelectItem key={value} value={value}>
                                {label}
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
            <div className="space-y-2">
              <FormLabel>{t("settings.appearance.label")}</FormLabel>
              <Tabs value={themePreference} onValueChange={handleThemeChange}>
                <TabsList data-testid="settings-appearance">
                  {THEME_OPTIONS.map((option) => (
                    <TabsTrigger
                      key={option}
                      data-testid={`settings-appearance-${option}`}
                      value={option}
                    >
                      {t(`settings.appearance.${option}`)}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <p className="text-xs text-muted-foreground">{t("settings.appearance.hint")}</p>
            </div>
            <FormField
              control={form.control}
              name="timezone"
              render={({ field }) => {
                const handleValueChange = (value: string | null) => {
                  if (value) field.onChange(value);
                };

                return (
                  <FormItem>
                    <FormLabel>{t("settings.timezone")}</FormLabel>
                    <FormControl>
                      <Select
                        items={timezoneOptions}
                        value={field.value}
                        onValueChange={handleValueChange}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {timezoneOptions.map(({ value, label }) => (
                              <SelectItem key={value} value={value}>
                                {label}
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
          </div>
        </div>
      </form>
    </Form>
  );
};
