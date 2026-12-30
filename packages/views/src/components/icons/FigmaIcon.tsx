import { siFigma } from "simple-icons";
import React from "react";

export const FigmaIcon = React.forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(
  (props, ref) => (
    <svg
      ref={ref}
      aria-label={siFigma.title}
      fill="currentColor"
      role="img"
      viewBox="0 0 24 24"
      {...props}
    >
      <path d={siFigma.path} />
    </svg>
  ),
);

FigmaIcon.displayName = "FigmaIcon";
