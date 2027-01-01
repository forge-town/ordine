import { Check } from "lucide-react";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { AgentAvatar } from "../../../../components/AgentAvatar";
import type { ThemeSkin } from "../../../../store/themeStore";

export interface SkinPreviewCardProps {
  description: string;
  selected: boolean;
  skin: ThemeSkin;
  tag?: string;
  title: string;
  onSelect: (skin: ThemeSkin) => void;
}

export const SkinPreviewCard = ({
  description,
  selected,
  skin,
  tag,
  title,
  onSelect,
}: SkinPreviewCardProps) => {
  const isPixel = skin === "pixel";

  const handleClick = () => {
    onSelect(skin);
  };

  return (
    <Button
      unstyled
      aria-pressed={selected}
      className={cn(
        "group flex w-full cursor-pointer flex-col overflow-hidden rounded-xl border bg-surface text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected
          ? "border-foreground/75 ring-1 ring-foreground/20"
          : "border-border/80 hover:border-border-strong",
      )}
      data-selected={selected ? "true" : "false"}
      data-testid={`skin-option-${skin}`}
      type="button"
      onClick={handleClick}
    >
      {/* Visual Mini-Workbench Preview */}
      {isPixel ? (
        <div
          aria-hidden="true"
          className="relative h-36 w-full overflow-hidden border-b border-border/60 bg-[#f6f7fa] p-3 font-mono text-[#17191d]"
          data-skin-preview="pixel"
          style={{
            backgroundImage: "radial-gradient(circle, rgb(23 25 29 / 20%) 1px, transparent 1px)",
            backgroundSize: "12px 12px",
          }}
        >
          <div className="flex h-full border-2 border-[#1c1f24] bg-white shadow-[3px_3px_0_#1c1f24]">
            {/* Mini Pixel Sidebar */}
            <div className="flex w-16 shrink-0 flex-col gap-1.5 border-r-2 border-[#1c1f24] bg-[#f3f4f7] p-2">
              <div className="h-2.5 w-10 bg-[#1c1f24]" />
              <div className="h-2 w-11 border border-[#1c1f24] bg-white" />
              <div className="h-2 w-9 bg-[#d3d8e2]" />
              <div className="mt-auto h-2 w-8 bg-[#266df0]" />
            </div>
            {/* Mini Pixel Main Stage */}
            <div className="flex min-w-0 flex-1 flex-col justify-between p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <AgentAvatar
                    avatar="pixel:astronaut"
                    className="size-5 border border-[#1c1f24]"
                    name="任务指挥官"
                    size="xs"
                  />
                  <span className="text-[10px] font-bold tracking-wide text-[#17191d]">
                    ORDINE.EXE
                  </span>
                </div>
                <span className="border border-[#1c1f24] bg-[#f2f4f7] px-1 py-0.5 text-[8px] font-semibold">
                  PIXEL
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="h-2 w-4/5 bg-[#1c1f24]/80" />
                <div className="h-2 w-3/5 bg-[#626b7a]/40" />
              </div>
              <div className="flex items-center justify-end gap-1.5">
                <span className="border border-[#1c1f24] bg-white px-1.5 py-0.5 text-[8px] shadow-[1px_1px_0_#1c1f24]">
                  预览
                </span>
                <span className="border border-[#1c1f24] bg-[#1c1f24] px-1.5 py-0.5 text-[8px] text-white shadow-[2px_2px_0_#266df0]">
                  运行
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="relative h-36 w-full overflow-hidden border-b border-border/60 bg-[#f6f7fa] p-3 text-[#17191d]"
          data-skin-preview="default"
        >
          <div
            className="flex h-full overflow-hidden border border-[#e3e6ed] bg-white shadow-sm"
            style={{ borderRadius: "10px" }}
          >
            {/* Mini Modern Sidebar */}
            <div className="flex w-16 shrink-0 flex-col gap-1.5 border-r border-[#e5e8ef] bg-[#f3f4f7] p-2">
              <div className="h-2.5 w-10 bg-[#1c1f24]/85" style={{ borderRadius: "4px" }} />
              <div className="h-2 w-11 bg-[#e4e7ef]" style={{ borderRadius: "4px" }} />
              <div className="h-2 w-9 bg-[#e4e7ef]/80" style={{ borderRadius: "4px" }} />
              <div className="mt-auto h-2 w-8 bg-[#266df0]/75" style={{ borderRadius: "9999px" }} />
            </div>
            {/* Mini Modern Main Stage */}
            <div className="flex min-w-0 flex-1 flex-col justify-between p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <AgentAvatar avatar="pixel:orbit" className="size-5" name="墨宝" size="xs" />
                  <span className="text-[10px] font-semibold text-[#17191d]">Ordine</span>
                </div>
                <span
                  className="border border-[#e5e8ef] bg-[#f5f6f9] px-1.5 py-0.5 text-[8px] text-[#626b7a]"
                  style={{ borderRadius: "9999px" }}
                >
                  极简
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="h-2 w-4/5 bg-[#17191d]/75" style={{ borderRadius: "9999px" }} />
                <div className="h-2 w-3/5 bg-[#626b7a]/30" style={{ borderRadius: "9999px" }} />
              </div>
              <div className="flex items-center justify-end gap-1.5">
                <span
                  className="border border-[#dce1ea] bg-white px-1.5 py-0.5 text-[8px] text-[#17191d]"
                  style={{ borderRadius: "6px" }}
                >
                  预览
                </span>
                <span
                  className="bg-[#1c1f24] px-1.5 py-0.5 text-[8px] text-white"
                  style={{ borderRadius: "6px" }}
                >
                  运行
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Card Caption */}
      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground">{title}</span>
            {tag && !selected ? (
              <Badge className="px-1.5 text-[10px]" variant="secondary">
                {tag}
              </Badge>
            ) : null}
          </div>
          {selected ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
              <Check className="size-3" />
              <span>使用中</span>
            </span>
          ) : null}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
    </Button>
  );
};
