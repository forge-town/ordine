import { executionText } from "@repo/views/locales/execution";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "../locales/en.json";
import zh from "../locales/zh.json";

const resources = {
  en: { translation: { ...en, executionUi: executionText.en } },
  zh: { translation: { ...zh, executionUi: executionText.zh } },
};

i18n.use(initReactI18next).init({
  resources,
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export default i18n;
