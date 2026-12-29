import React from "react";
import { siDeepseek } from "simple-icons";

export const DeepSeekIcon = React.forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(
  (props, ref) => (
    <svg ref={ref} aria-label="DeepSeek" fill="#4D6BFE" role="img" viewBox="0 0 24 24" {...props}>
      <path d={siDeepseek.path} />
    </svg>
  ),
);

DeepSeekIcon.displayName = "DeepSeekIcon";
