import React from "react";
import { siClaude } from "simple-icons";

export const ClaudeIcon = React.forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(
  (props, ref) => (
    <svg
      ref={ref}
      aria-label="Claude"
      fill={`#${siClaude.hex}`}
      role="img"
      viewBox="0 0 24 24"
      {...props}
    >
      <path d={siClaude.path} />
    </svg>
  ),
);

ClaudeIcon.displayName = "ClaudeIcon";
