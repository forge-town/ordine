import { resolveInitialLanguage } from "@repo/views/lib/i18n";

export const getServerLanguage = (headers: Headers) =>
  resolveInitialLanguage(headers.get("cookie")?.match(/(?:^|;\s*)i18next=([^;]+)/)?.[1]);
