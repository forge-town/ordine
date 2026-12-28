import { useTranslation } from "react-i18next";
import { useOne } from "@refinedev/core";
import type { ExecutionInputAsset } from "@repo/schemas";
export const InputAssetDetails = ({
  id,
  dataProviderName,
}: {
  id: string;
  dataProviderName?: string;
}) => {
  const { t } = useTranslation();

  const { result, query } = useOne<ExecutionInputAsset>({
    dataProviderName,
    resource: "artifacts",
    id,
    queryOptions: { enabled: Boolean(id), retry: false },
  });

  return (
    <div className="break-all text-xs text-muted-foreground">
      {query.isLoading ? (
        t("executionUi.readingFileFingerprint")
      ) : query.error ? (
        t("executionUi.cannotReadFile", { message: query.error.message })
      ) : result ? (
        <>
          <div>
            {result.name} · {result.sizeBytes} bytes
          </div>
          <div>SHA-256 {result.sha256}</div>
        </>
      ) : null}
    </div>
  );
};
