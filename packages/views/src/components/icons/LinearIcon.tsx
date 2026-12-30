import { siLinear } from "simple-icons";
import React from "react";

export const LinearIcon = React.forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(
  (props, ref) => (
    <svg
      ref={ref}
      aria-label={siLinear.title}
      fill="currentColor"
      role="img"
      viewBox="0 0 24 24"
      {...props}
    >
      <path d={siLinear.path} />
    </svg>
  ),
);

LinearIcon.displayName = "LinearIcon";
