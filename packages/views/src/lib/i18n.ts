import { browserStorage } from "@repo/ui/lib/browserStorage";
import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import { Result } from "neverthrow";
import { executionText } from "../locales/execution";
import { safeJsonParse } from "./safeJson";

export const SETTINGS_STORAGE_KEY = "ordine_settings_v1";

const supportedLanguage = (value: unknown) => {
  if (typeof value !== "string") return undefined;
  const code = value.toLowerCase().split(/[-_]/)[0];

  return code === "zh" || code === "en" ? code : undefined;
};

export const resolveInitialLanguage = (value?: string) => supportedLanguage(value) ?? "zh";

const readCookie = Result.fromThrowable(
  () => document.cookie.match(/(?:^|;\s*)i18next=([^;]+)/)?.[1],
);

export const getSavedLanguage = () => {
  const raw = browserStorage.getItem(SETTINGS_STORAGE_KEY);
  const settings = raw
    ? safeJsonParse<{ language?: { language?: unknown } }>(raw).unwrapOr(null)
    : null;

  return (
    supportedLanguage(settings?.language?.language) ??
    supportedLanguage(readCookie().unwrapOr(undefined)) ??
    supportedLanguage(browserStorage.getItem("i18nextLng"))
  );
};

export const initializeI18n = (en: object, zh: object) => {
  const browser = typeof document !== "undefined";
  if (browser) {
    i18n.use(LanguageDetector);
    i18n.on("languageChanged", (language) => {
      document.documentElement.lang = resolveInitialLanguage(language);
    });
  }

  void i18n.use(initReactI18next).init({
    resources: {
      en: { translation: { ...en, executionUi: executionText.en } },
      zh: { translation: { ...zh, executionUi: executionText.zh } },
    },
    lng: browser ? resolveInitialLanguage(getSavedLanguage()) : "zh",
    fallbackLng: "zh",
    supportedLngs: ["en", "zh"],
    interpolation: { escapeValue: false },
    detection: {
      order: ["cookie", "localStorage", "navigator"],
      caches: ["cookie", "localStorage"],
      lookupCookie: "i18next",
    },
    react: {
      transSupportBasicHtmlNodes: true,
      transKeepBasicHtmlNodesFor: ["br", "i", "p", "span", "strong"],
    },
  });

  return i18n;
};
