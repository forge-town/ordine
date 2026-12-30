import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";

interface SaveButtonProps {
  className?: string;
  onSave: () => void;
  saved: boolean;
  size?: "default" | "sm";
}

export const SaveButton = ({ className, onSave, saved, size = "sm" }: SaveButtonProps) => {
  const { t } = useTranslation();
  const handleSave = () => onSave();

  return (
    <Button
      className={className}
      size={size}
      type="button"
      variant={saved ? "secondary" : "default"}
      onClick={handleSave}
    >
      {saved ? t("settings.saved") : t("settings.saveChanges")}
    </Button>
  );
};
