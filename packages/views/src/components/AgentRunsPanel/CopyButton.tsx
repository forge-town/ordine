import { useCopyText } from "../../hooks/useCopyText";
import { useTranslation } from "react-i18next";
import { Copy, Check, AlertTriangle } from "lucide-react";
import { Button } from "@repo/ui/button";

interface CopyButtonProps {
  text: string;
}

export const CopyButton = ({ text }: CopyButtonProps) => {
  const { t } = useTranslation();
  const { copyState, handleCopy } = useCopyText(text);
  const label = t(
    copyState === "copied"
      ? "executionUi.copied"
      : copyState === "failed"
        ? "executionUi.couldNotCopyToTheClipboard"
        : "executionUi.copy",
  );

  return (
    <Button
      aria-label={label}
      className="h-5 w-5 shrink-0 text-muted-foreground hover:text-foreground"
      size="icon"
      variant="ghost"
      onClick={handleCopy}
    >
      {copyState === "copied" ? (
        <Check className="h-3 w-3" />
      ) : copyState === "failed" ? (
        <AlertTriangle className="h-3 w-3 text-destructive" />
      ) : (
        <Copy className="h-3 w-3" />
      )}
    </Button>
  );
};
