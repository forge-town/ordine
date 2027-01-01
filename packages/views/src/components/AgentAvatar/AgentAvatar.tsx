import { useState } from "react";
import { isSafeAgentAvatarDataUrl } from "@repo/schemas";
import { cn } from "@repo/ui/lib/utils";
import {
  MOBAO_BASE_PATH,
  MOBAO_BODY_PATH,
  MOBAO_RING_PATH,
  resolveAgentAvatarPreset,
  type AgentAvatarPreset,
} from "./agentAvatarPresets";

export type AgentAvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

export interface AgentAvatarProps {
  avatar?: string | null;
  className?: string;
  name?: string | null;
  seed?: string | null;
  size?: AgentAvatarSize;
}

const SIZE_CLASSES: Record<AgentAvatarSize, string> = {
  xs: "size-5 rounded-md",
  sm: "size-6 rounded-md",
  md: "size-8 rounded-lg",
  lg: "size-11 rounded-xl",
  xl: "size-14 rounded-2xl",
};

const renderMobaoAccessory = (preset: AgentAvatarPreset) => {
  const { accent, background, id, ink, secondaryAccent } = preset;

  switch (id) {
    case "pixel:orbit": {
      return (
        <path d="M137 4 L140 11 L147 14 L140 17 L137 24 L134 17 L127 14 L134 11 Z" fill={accent} />
      );
    }
    case "pixel:astronaut": {
      return (
        <g transform="rotate(-13.3 80 80)">
          <path
            d="M36 28 Q80 18 124 28 Q126 35 117 37 Q80 28 43 37 Q34 35 36 28 Z"
            fill={background}
          />
          <path d="M42 25 L30 2 Q80 -16 130 2 L118 25 Q80 17 42 25 Z" fill={ink} />
          <path d="M42.5 21.5 Q80 13.5 117.5 21.5 L116 26 Q80 18 44 26 Z" fill={accent} />
          <path
            d="M36 27.5 Q80 18.5 124 27.5 Q125 32.5 117 34 Q80 25.5 43 34 Q35 32.5 36 27.5 Z"
            fill={ink}
          />
          <path
            d="M80 -3 L83.5 4.5 L91 8 L83.5 11.5 L80 19 L76.5 11.5 L69 8 L76.5 4.5 Z"
            fill={secondaryAccent}
          />
        </g>
      );
    }
    case "pixel:architect": {
      return (
        <g transform="rotate(-13.3 80 80)">
          <rect
            fill={accent}
            fillOpacity="0.22"
            height="28"
            rx="7"
            stroke={accent}
            strokeWidth="5.5"
            width="36"
            x="40"
            y="53"
          />
          <rect
            fill={accent}
            fillOpacity="0.22"
            height="28"
            rx="7"
            stroke={accent}
            strokeWidth="5.5"
            width="36"
            x="84"
            y="53"
          />
          <path d="M76 66 H84" stroke={accent} strokeLinecap="round" strokeWidth="5.5" />
          <path
            d="M47 60 L54 60"
            stroke={secondaryAccent}
            strokeLinecap="round"
            strokeWidth="3.5"
          />
          <path
            d="M91 60 L98 60"
            stroke={secondaryAccent}
            strokeLinecap="round"
            strokeWidth="3.5"
          />
        </g>
      );
    }
    case "pixel:coder": {
      return (
        <g transform="rotate(-13.3 80 80)">
          <path
            d="M21 76 A61 61 0 0 1 139 76"
            fill="none"
            stroke={accent}
            strokeLinecap="round"
            strokeWidth="10"
          />
          <rect fill={accent} height="34" rx="9" width="18" x="9" y="56" />
          <rect fill={secondaryAccent} height="20" rx="5" width="7" x="12" y="63" />
          <rect fill={accent} height="34" rx="9" width="18" x="133" y="56" />
          <rect fill={secondaryAccent} height="20" rx="5" width="7" x="141" y="63" />
        </g>
      );
    }
    case "pixel:scout": {
      return (
        <g transform="rotate(-13.3 80 80)">
          <path d="M30 33 Q80 20 130 33" fill="none" stroke={accent} strokeWidth="9" />
          <circle cx="60" cy="30" fill={secondaryAccent} r="14" stroke={accent} strokeWidth="5.5" />
          <circle
            cx="100"
            cy="30"
            fill={secondaryAccent}
            r="14"
            stroke={accent}
            strokeWidth="5.5"
          />
          <circle cx="56" cy="26" fill="#ffffff" r="4" />
          <circle cx="96" cy="26" fill="#ffffff" r="4" />
        </g>
      );
    }
    case "pixel:sentinel": {
      return (
        <g transform="rotate(-13.3 80 80)">
          <path d="M68 23 Q80 -14 92 23 Z" fill={accent} />
          <path d="M52 27 Q80 12 108 27 Q80 35 52 27 Z" fill={accent} />
          <path d="M74 10 L80 2 L86 10 L80 16 Z" fill={secondaryAccent} />
        </g>
      );
    }
    case "pixel:forge": {
      return (
        <g transform="rotate(-13.3 80 80)">
          <path
            d="M34 32 Q80 20 126 32 Q126 38 118 39 Q80 30 42 39 Q34 38 34 32 Z"
            fill={background}
          />
          <path d="M38 30 A44 40 0 0 1 122 30 Z" fill={accent} />
          <path d="M72 -7 H88 L90 28 H70 Z" fill={secondaryAccent} />
          <path d="M32 29 Q80 18 128 29 Q129 35 120 36 Q80 27 40 36 Q31 35 32 29 Z" fill={accent} />
        </g>
      );
    }
    case "pixel:spark": {
      return (
        <g transform="rotate(-13.3 80 80)">
          <path
            d="M48 27 L42 -3 L66 13 L80 -12 L94 13 L118 -3 L112 27 Q80 19 48 27 Z"
            fill={accent}
            stroke={background}
            strokeLinejoin="round"
            strokeWidth="3.5"
          />
          <circle cx="80" cy="-12" fill={secondaryAccent} r="4.5" />
          <circle cx="42" cy="-3" fill={secondaryAccent} r="3.5" />
          <circle cx="118" cy="-3" fill={secondaryAccent} r="3.5" />
        </g>
      );
    }
    case "pixel:cat": {
      return (
        <g transform="rotate(-13.3 80 80)">
          <path d="M34 38 L24 -4 L64 22 Z" fill={ink} />
          <path d="M37 31 L32 8 L54 22 Z" fill={accent} />
          <path d="M126 38 L136 -4 L96 22 Z" fill={ink} />
          <path d="M123 31 L128 8 L106 22 Z" fill={accent} />
        </g>
      );
    }
    case "pixel:owl": {
      return (
        <g transform="rotate(-13.3 80 80)">
          <path d="M46 28 Q80 18 114 28 L112 34 Q80 25 48 34 Z" fill={background} />
          <path d="M26 15 L80 -10 L134 15 L80 30 Z" fill={secondaryAccent} />
          <path d="M48 21 V32 Q80 40 112 32 V21 L80 30 Z" fill={ink} />
          <path d="M125 18 V44" stroke={accent} strokeLinecap="round" strokeWidth="5.5" />
          <circle cx="125" cy="47" fill={accent} r="5.5" />
        </g>
      );
    }
    case "pixel:ghost": {
      return (
        <g transform="rotate(-13.3 80 80)">
          <path
            d="M54 26 Q42 6 36 -4"
            fill="none"
            stroke={accent}
            strokeLinecap="round"
            strokeWidth="6.5"
          />
          <circle cx="36" cy="-6" fill={secondaryAccent} r="8" stroke={accent} strokeWidth="4" />
          <path
            d="M106 26 Q118 6 124 -4"
            fill="none"
            stroke={accent}
            strokeLinecap="round"
            strokeWidth="6.5"
          />
          <circle cx="124" cy="-6" fill={secondaryAccent} r="8" stroke={accent} strokeWidth="4" />
        </g>
      );
    }
    case "pixel:wizard": {
      return (
        <g transform="rotate(-13.3 80 80)">
          <path
            d="M24 31 Q80 14 136 31 Q136 38 124 39 Q80 27 36 39 Q24 38 24 31 Z"
            fill={background}
          />
          <path d="M44 26 L75 -20 Q82 -24 88 -14 L116 26 Z" fill={accent} />
          <path d="M22 29 Q80 13 138 29 Q138 35 124 36 Q80 24 36 36 Q22 35 22 29 Z" fill={accent} />
          <path d="M46 20 Q80 12 114 20 L116 26 Q80 18 44 26 Z" fill={secondaryAccent} />
          <path
            d="M80 -2 L82.6 3.5 L88 6 L82.6 8.5 L80 14 L77.4 8.5 L72 6 L77.4 3.5 Z"
            fill={secondaryAccent}
          />
        </g>
      );
    }
  }
};

export const AgentAvatar = ({ avatar, className, name, seed, size = "md" }: AgentAvatarProps) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const isCustomImage = Boolean(avatar && isSafeAgentAvatarDataUrl(avatar) && failedSrc !== avatar);

  const handleImageError = () => {
    setFailedSrc(avatar ?? null);
  };

  if (isCustomImage && avatar) {
    return (
      <span
        className={cn(
          "relative inline-flex shrink-0 overflow-hidden border border-border/80 bg-surface-2 select-none",
          SIZE_CLASSES[size],
          className,
        )}
        data-slot="agent-avatar"
      >
        <img
          alt={name ? `${name} 头像` : "智能体头像"}
          className="size-full object-cover"
          src={avatar}
          onError={handleImageError}
        />
      </span>
    );
  }

  const preset = resolveAgentAvatarPreset(avatar, seed ?? name);

  return (
    <span
      aria-label={name ? `${name} 头像` : preset.label}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden border select-none",
        SIZE_CLASSES[size],
        className,
      )}
      data-avatar-preset={preset.id}
      data-slot="agent-avatar"
      role="img"
      style={{
        backgroundColor: preset.background,
        borderColor: preset.border,
      }}
    >
      <svg aria-hidden="true" className="size-[90%]" fill="none" viewBox="-14 -30 188 182">
        <g fill={preset.ink} fillRule="evenodd">
          <path d={MOBAO_BODY_PATH} />
          <path d={MOBAO_RING_PATH} />
          <path d={MOBAO_BASE_PATH} />
        </g>
        {renderMobaoAccessory(preset)}
      </svg>
    </span>
  );
};
