import { siNotion } from "simple-icons";
import React from "react";

export const NotionIcon = React.forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(
  (props, ref) => (
    <svg
      ref={ref}
      aria-label={siNotion.title}
      fill="currentColor"
      role="img"
      viewBox="0 0 24 24"
      {...props}
    >
      <path d={siNotion.path} />
    </svg>
  ),
);

NotionIcon.displayName = "NotionIcon";
