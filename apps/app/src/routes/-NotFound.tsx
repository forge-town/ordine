import { useTranslation } from "react-i18next";
export const NotFound = () => {
  const { t } = useTranslation();

  return (
    <div className="flex h-screen items-center justify-center text-muted-foreground">
      <p>{t("executionUi.404PageNotFound")}</p>
    </div>
  );
};
