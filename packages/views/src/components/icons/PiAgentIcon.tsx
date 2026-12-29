import React from "react";

export const PiAgentIcon = React.forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(
  (props, ref) => (
    <svg
      ref={ref}
      aria-label="Pi Agent"
      fill="currentColor"
      fillRule="evenodd"
      role="img"
      viewBox="0 0 24 24"
      {...props}
    >
      <path clipRule="evenodd" d="M1 1h16.5v11H12v5.5H6.5V23H1V1zm5.5 5.5V12H12V6.5H6.5z" />
      <path d="M17.5 12H23v11h-5.5V12z" />
    </svg>
  ),
);

PiAgentIcon.displayName = "PiAgentIcon";
