import { Input } from "@repo/ui/input";
import { useRef, type ChangeEvent } from "react";
import { FileUp, FolderUp, Plus, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ui/dropdown-menu";

export type AttachMenuProps = {
  disabled?: boolean;
  onAttach: (files: File[]) => void | Promise<void>;
};

type AttachMenuEntry = {
  icon: LucideIcon;
  id: string;
  labelKey: string;
  onSelect: () => void;
};

export const AttachMenu = ({ disabled = false, onAttach }: AttachMenuProps) => {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    if (files.length > 0) {
      void onAttach(files);
    }
  };

  const entries: AttachMenuEntry[] = [
    {
      icon: FileUp,
      id: "files",
      labelKey: "workspace.agentBar.composer.attachMenu.files",
      onSelect: () => fileInputRef.current?.click(),
    },
    {
      icon: FolderUp,
      id: "folder",
      labelKey: "workspace.agentBar.composer.attachMenu.folder",
      onSelect: () => folderInputRef.current?.click(),
    },
  ];

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={t("workspace.agentBar.composer.attach")}
              className="h-7 w-7 rounded-lg"
              data-testid="agent-composer-attach-trigger"
              disabled={disabled}
              size="icon"
              type="button"
              variant="ghost"
            />
          }
        >
          <Plus className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="top">
          {entries.map((entry) => {
            const handleAttach = entry.onSelect;

            return (
              <DropdownMenuItem
                key={entry.id}
                data-testid={`agent-composer-attach-${entry.id}`}
                onClick={handleAttach}
              >
                <entry.icon className="mr-2 h-3.5 w-3.5" />
                {t(entry.labelKey)}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      <Input
        ref={fileInputRef}
        multiple
        unstyled
        className="hidden"
        data-testid="agent-composer-file-input"
        type="file"
        onChange={handleInputChange}
      />
      <Input
        ref={folderInputRef}
        multiple
        unstyled
        className="hidden"
        data-testid="agent-composer-folder-input"
        type="file"
        {...({ directory: "", webkitdirectory: "" } as Record<string, string>)}
        onChange={handleInputChange}
      />
    </>
  );
};
