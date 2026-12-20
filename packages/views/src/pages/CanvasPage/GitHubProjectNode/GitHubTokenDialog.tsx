import { Dialog } from "@repo/ui/dialog";
import { GitHubTokenDialogContent } from "./GitHubTokenDialogContent";

export interface GitHubTokenDialogProps {
  open: boolean;
  onClose: () => void;
  onTokenSaved?: (token: string | null) => void;
}

export const GitHubTokenDialog = ({ open, onClose, onTokenSaved }: GitHubTokenDialogProps) => {
  const handleOpenChange = (v: boolean) => {
    if (!v) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {open && (
        <GitHubTokenDialogContent
          handleClose={() => onClose()}
          handleTokenSaved={onTokenSaved ? (t) => onTokenSaved(t) : undefined}
        />
      )}
    </Dialog>
  );
};
