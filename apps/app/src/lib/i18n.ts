import { executionText } from "@repo/views/locales/execution";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { browserStorage } from "@repo/ui/lib/browserStorage";

import en from "../locales/en.json";
import zh from "../locales/zh.json";

const resources = {
  en: { translation: { ...en, executionUi: executionText.en } },
  zh: { translation: { ...zh, executionUi: executionText.zh } },
};

export const getSavedLanguage = (): string | undefined =>
  browserStorage.getItem("i18nextLng") ?? getCookie("i18next");

const getCookie = (name: string): string | undefined => {
  if (typeof document === "undefined") return undefined;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(";").shift();

  return undefined;
};

export const initialSavedLanguage = getSavedLanguage();
export const resolveInitialLanguage = (savedLanguage?: string) => {
  const normalizedLanguage = savedLanguage?.toLowerCase();
  if (normalizedLanguage?.startsWith("en")) {
    return "en";
  }
  if (normalizedLanguage?.startsWith("zh")) {
    return "zh";
  }

  return "zh";
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    lng: resolveInitialLanguage(initialSavedLanguage),
    fallbackLng: "zh",
    supportedLngs: ["en", "zh"],
    interpolation: {
      escapeValue: false,
    },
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

export default i18n;
