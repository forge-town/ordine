import React from "react";

export const ZCodeIcon = React.forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(
  (props, ref) => (
    <svg
      ref={ref}
      aria-label="ZCode"
      fill="currentColor"
      fillRule="evenodd"
      role="img"
      viewBox="0 0 24 24"
      {...props}
    >
      <path d="M12.105 2L9.927 4.953H.653L2.83 2h9.276zM23.254 19.048L21.078 22h-9.242l2.174-2.952h9.244zM24 2L9.264 22H0L14.736 2H24z" />
    </svg>
  ),
);

ZCodeIcon.displayName = "ZCodeIcon";
