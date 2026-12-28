import { resolveInitialLanguage } from "../../../../lib/i18n";
import { Button } from "@repo/ui/button";
import { useEffect } from "react";
import { toastStore } from "../../../../store/toastStore";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { z } from "zod/v4";
import { zodResolver } from "@hookform/resolvers/zod";
import { useStore } from "zustand";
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

  return (
    <Form {...form}>
      <form className="space-y-6" onSubmit={form.handleSubmit(handleSubmit)}>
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
                    <SelectTrigger className="w-full max-w-64">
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
          <div
            className="flex w-fit gap-1 rounded-md bg-muted p-1"
            data-testid="settings-appearance"
          >
            {THEME_OPTIONS.map((option) => {
              const handleThemeClick = () => setThemePreference(option);

              return (
                <Button
                  key={option}
                  unstyled
                  aria-pressed={themePreference === option}
                  className={
                    themePreference === option
                      ? "rounded-md bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-sm ring-1 ring-border"
                      : "rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                  }
                  data-testid={`settings-appearance-${option}`}
                  type="button"
                  onClick={handleThemeClick}
                >
                  {t(`settings.appearance.${option}`)}
                </Button>
              );
            })}
          </div>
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
                    <SelectTrigger className="w-full max-w-64">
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
        <SaveButton
          saved={saved && !form.formState.isDirty}
          onSave={form.handleSubmit(handleSubmit)}
        />
      </form>
    </Form>
  );
};
