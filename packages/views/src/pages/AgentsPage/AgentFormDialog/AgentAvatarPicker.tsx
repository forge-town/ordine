import { type ChangeEvent, useRef, useState } from "react";
import { Shuffle, Upload } from "lucide-react";
import { isSafeAgentAvatarDataUrl } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { cn } from "@repo/ui/lib/utils";
import {
  AGENT_AVATAR_PRESETS,
  AgentAvatar,
  pickRandomAgentAvatar,
  processUploadedAgentAvatar,
  resolveAgentAvatarPreset,
} from "../../../components/AgentAvatar";

export interface AgentAvatarPickerProps {
  value: string;
  onChange: (nextValue: string) => void;
}

export const AgentAvatarPicker = ({ value, onChange }: AgentAvatarPickerProps) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const isCustomImage = isSafeAgentAvatarDataUrl(value);
  const activePreset = isCustomImage ? null : resolveAgentAvatarPreset(value);

  const handleSelectPreset = (presetId: string) => () => {
    setUploadError(null);
    onChange(presetId);
  };

  const handleShuffleClick = () => {
    setUploadError(null);
    onChange(pickRandomAgentAvatar(value));
  };

  const handleUploadTriggerClick = () => {
    setUploadError(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    void processUploadedAgentAvatar(file).match(
      (dataUrl) => {
        setUploadError(null);
        onChange(dataUrl);
      },
      (message) => {
        setUploadError(message);
      },
    );
  };

  return (
    <div className="space-y-2" data-testid="agent-avatar-picker">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="font-medium text-foreground/75">头像形象</span>
          <span className="text-muted-foreground">·</span>
          <span className="text-muted-foreground" data-testid="agent-avatar-selected-label">
            {isCustomImage ? "自定义图片" : (activePreset?.label ?? "经典墨宝")}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            className="h-6 gap-1 rounded-md px-2 text-[11px] font-normal text-muted-foreground hover:text-foreground"
            data-testid="agent-avatar-shuffle"
            size="xs"
            type="button"
            variant="ghost"
            onClick={handleShuffleClick}
          >
            <Shuffle className="size-3" />
            <span>随机</span>
          </Button>
          <Button
            className="h-6 gap-1 rounded-md px-2 text-[11px] font-normal text-muted-foreground hover:text-foreground"
            data-testid="agent-avatar-upload-trigger"
            size="xs"
            type="button"
            variant="ghost"
            onClick={handleUploadTriggerClick}
          >
            <Upload className="size-3" />
            <span>上传图片</span>
          </Button>
          <Input
            ref={fileInputRef}
            accept="image/png,image/jpeg,image/webp"
            aria-label="上传自定义头像"
            className="hidden"
            data-testid="agent-avatar-file-input"
            type="file"
            onChange={handleFileChange}
          />
        </div>
      </div>

      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
        {AGENT_AVATAR_PRESETS.map((preset) => {
          const isSelected = !isCustomImage && activePreset?.id === preset.id;

          return (
            <Button
              key={preset.id}
              unstyled
              aria-label={`选择头像：${preset.label}`}
              aria-pressed={isSelected}
              className={cn(
                "group flex size-8 cursor-pointer items-center justify-center rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/30",
                isSelected
                  ? "scale-[1.06] ring-2 ring-foreground ring-offset-1 ring-offset-background"
                  : "opacity-80 hover:scale-[1.04] hover:opacity-100",
              )}
              data-testid={`agent-avatar-option-${preset.id}`}
              title={preset.label}
              type="button"
              onClick={handleSelectPreset(preset.id)}
            >
              <AgentAvatar avatar={preset.id} className="size-7 rounded-md" size="sm" />
            </Button>
          );
        })}
      </div>

      {uploadError ? (
        <p className="text-[11px] text-destructive" role="alert">
          {uploadError}
        </p>
      ) : null}
    </div>
  );
};
