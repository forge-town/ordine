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
      className="flex flex-wrap items-center justify-end gap-3 border-b border-border px-5 py-3"
    >
      <span className="text-xs text-muted-foreground" role="status">
        {notice}
      </span>
      <Button size="sm" variant="outline" onClick={handleCopyMcp}>
        {t("executionUi.copyMcpConfiguration")}
      </Button>
    </section>
  );
};
