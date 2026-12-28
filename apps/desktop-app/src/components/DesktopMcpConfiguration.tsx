import { useTranslation } from "react-i18next";
import { useState } from "react";
import { ResultAsync } from "neverthrow";
import { Button } from "@repo/ui/button";
import { readMcpConfiguration } from "../integrations/sidecar/server";

export const DesktopMcpConfiguration = () => {
  const { t } = useTranslation();

  const [notice, setNotice] = useState("");
  const handleCopyMcp = () => {
    void readMcpConfiguration()
      .andThen((configuration) =>
        ResultAsync.fromPromise(
          navigator.clipboard.writeText(JSON.stringify(configuration, null, 2)),
          () => new Error(t("executionUi.couldNotCopyToTheClipboard")),
        ),
      )
      .match(
        () => setNotice(t("executionUi.mcpConfigurationCopiedItUsesASeparate")),
        (error) => setNotice(error.message),
      );
  };

  return (
    <section
      aria-label={t("executionUi.nativeMcpConfiguration")}
      className="flex min-w-0 flex-wrap items-center justify-end gap-2"
    >
      <span
        className="max-w-sm break-words text-xs text-muted-foreground empty:hidden"
        role="status"
      >
        {notice}
      </span>
      <Button size="sm" variant="outline" onClick={handleCopyMcp}>
        {t("executionUi.copyMcpConfiguration")}
      </Button>
    </section>
  );
};
