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
import { SectionHeader } from "../../SectionHeader";

const SAVED_INDICATOR_MS = 2000;

const languageSchema = z.object({
  language: z.string(),
  timezone: z.string(),
});

type LanguageFormValues = z.infer<typeof languageSchema>;

const THEME_OPTIONS: ThemePreference[] = ["light", "dark", "system"];

export const LanguageSection = () => {
  const { i18n, t } = useTranslation();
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
      language: values.language,
      timezone: values.timezone,
    },
  });

  const handleSubmit = async (formValues: LanguageFormValues) => {
    updateSection("language", formValues);
    const i18nLang = formValues.language.startsWith("zh") ? "zh" : "en";
    await i18n.changeLanguage(i18nLang);
    save();
    if (store.getState().saved) form.reset(formValues);
    else toastStore.getState().addToast({ title: t("settings.storageFailed"), type: "error" });
  };

  return (
    <Form {...form}>
      <form className="space-y-6" onSubmit={form.handleSubmit(handleSubmit)}>
        <SectionHeader description={t("settings.selectLanguage")} title={t("settings.language")} />
        <FormField
          control={form.control}
          name="language"
          render={({ field }) => {
            const handleValueChange = (value: string | null) => {
              if (value) field.onChange(value);
            };

            return (
              <FormItem>
                <FormLabel>{t("settings.language")}</FormLabel>
                <FormControl>
                  <Select value={field.value} onValueChange={handleValueChange}>
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="zh-CN">简体中文</SelectItem>
                        <SelectItem value="en-US">English (US)</SelectItem>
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
                  <Select value={field.value} onValueChange={handleValueChange}>
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="Asia/Shanghai">
                          {t("executionUi.asiaShanghaiUtc8")}
                        </SelectItem>
                        <SelectItem value="UTC">UTC</SelectItem>
                        <SelectItem value="America/New_York">
                          {t("executionUi.americaNewYorkUtc5")}
                        </SelectItem>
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
