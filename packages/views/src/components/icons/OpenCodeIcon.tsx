import React from "react";

export const OpenCodeIcon = React.forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(
  (props, ref) => (
    <svg
      ref={ref}
      aria-label="OpenCode"
      fill="currentColor"
      fillRule="evenodd"
      role="img"
      viewBox="0 0 24 24"
      {...props}
    >
      <path d="M16 6H8v12h8V6zm4 16H4V2h16v20z" />
    </svg>
  ),
);

OpenCodeIcon.displayName = "OpenCodeIcon";
