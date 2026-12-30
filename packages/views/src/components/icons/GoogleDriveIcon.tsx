import { siGoogledrive } from "simple-icons";
import React from "react";

export const GoogleDriveIcon = React.forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(
  (props, ref) => (
    <svg
      ref={ref}
      aria-label={siGoogledrive.title}
      fill="currentColor"
      role="img"
      viewBox="0 0 24 24"
      {...props}
    >
      <path d={siGoogledrive.path} />
    </svg>
  ),
);

GoogleDriveIcon.displayName = "GoogleDriveIcon";
