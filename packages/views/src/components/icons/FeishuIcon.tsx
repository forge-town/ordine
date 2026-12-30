import React from "react";

export const FeishuIcon = React.forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(
  (props, ref) => (
    <svg ref={ref} aria-label="飞书" fill="none" role="img" viewBox="0 0 24 24" {...props}>
      <path
        d="M4.2 3.6c-.4-.3-.9 0-.9.5v6.4c0 2.9 1.6 5.6 4.2 7l4.3 2.3c.3.2.7 0 .8-.3l1.3-4.6c.1-.3 0-.6-.3-.8L4.2 3.6Z"
        fill="#00D6B9"
      />
      <path
        d="M20.3 6.2c.4-.2.4-.8 0-1L13.9 2c-.4-.2-.9.1-.9.5v5.6c0 .4.2.7.5.9l6.8-2.8Z"
        fill="#3370FF"
      />
      <path
        d="M20.4 6.2 8.7 11.4c-.3.1-.4.5-.2.8l4.1 6.2c.2.4.8.4 1 0l7.1-11.5c.2-.3 0-.8-.3-.7Z"
        fill="#1456F0"
      />
    </svg>
  ),
);

FeishuIcon.displayName = "FeishuIcon";
