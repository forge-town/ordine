import { type ChangeEvent, type KeyboardEvent, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";

export interface AgentTagInputProps {
  placeholder?: string;
  value: string;
  onChange: (nextValue: string) => void;
}

const parseTags = (raw: string): string[] =>
  raw
    .split(/[,，]/u)
    .map((item) => item.trim())
    .filter(Boolean);

const handleContainerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
  if (event.nativeEvent.isComposing) return;
  if (event.key === "Enter" || event.code === "Enter") {
    event.preventDefault();
    event.stopPropagation();
  }
};

export const AgentTagInput = ({ placeholder, value, onChange }: AgentTagInputProps) => {
  const [draft, setDraft] = useState("");
  const tags = parseTags(value);

  const commitDraft = (raw: string) => {
    const incoming = parseTags(raw);
    if (incoming.length === 0) {
      setDraft("");

      return;
    }
    const merged = [...new Set([...tags, ...incoming])];
    onChange(merged.join(", "));
    setDraft("");
  };

  const handleDraftChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    if (/[,，]/u.test(next)) {
      commitDraft(next);

      return;
    }
    setDraft(next);
  };

  const handleDraftKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" || event.code === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      event.nativeEvent.preventDefault();
      if (draft.trim()) {
        commitDraft(draft);
      }

      return;
    }
    if (event.key === "Backspace" && !draft && tags.length > 0) {
      event.preventDefault();
      onChange(tags.slice(0, -1).join(", "));
    }
  };

  const handleDraftBlur = () => {
    if (draft.trim()) commitDraft(draft);
  };

  const handleRemoveTag = (tagToRemove: string) => () => {
    onChange(tags.filter((item) => item !== tagToRemove).join(", "));
  };

  return (
    <div
      className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-xl border border-border/75 bg-background px-2.5 py-1.5 transition-all focus-within:border-foreground/40 focus-within:ring-2 focus-within:ring-foreground/8"
      data-testid="agent-tags-container"
      onKeyDown={handleContainerKeyDown}
    >
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-foreground/90"
        >
          <span>{tag}</span>
          <Button
            unstyled
            aria-label={`移除标签 ${tag}`}
            className="inline-flex size-3.5 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground"
            type="button"
            onClick={handleRemoveTag(tag)}
          >
            <X className="size-2.5" />
          </Button>
        </span>
      ))}
      <Input
        aria-label="标签"
        className="h-6 min-w-[120px] flex-1 border-none bg-transparent px-1 text-xs shadow-none placeholder:text-muted-foreground/65 focus-visible:ring-0"
        data-prevent-form-submit="true"
        data-testid="agent-tags-input"
        placeholder={tags.length === 0 ? placeholder : "添加标签…"}
        value={draft}
        onBlur={handleDraftBlur}
        onChange={handleDraftChange}
        onKeyDown={handleDraftKeyDown}
      />
    </div>
  );
};
