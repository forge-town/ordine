import { cn } from "@repo/ui/lib/utils";

export const PixelOrdineMark = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    className={cn("shrink-0", className)}
    data-slot="pixel-ordine-mark"
    fill="currentColor"
    shapeRendering="crispEdges"
    viewBox="0 0 16 16"
  >
    {/* Top cap */}
    <rect height="2" width="2" x="7" y="1" />
    {/* Center pillar */}
    <rect height="10" width="2" x="7" y="5" />
    {/* Left pixel arc */}
    <rect height="1" width="2" x="4" y="2" />
    <rect height="1" width="2" x="3" y="3" />
    <rect height="1" width="2" x="2" y="4" />
    <rect height="6" width="2" x="1" y="5" />
    <rect height="1" width="2" x="2" y="11" />
    <rect height="1" width="2" x="3" y="12" />
    <rect height="1" width="2" x="4" y="13" />
    {/* Right pixel arc */}
    <rect height="1" width="2" x="10" y="2" />
    <rect height="1" width="2" x="11" y="3" />
    <rect height="1" width="2" x="12" y="4" />
    <rect height="6" width="2" x="13" y="5" />
    <rect height="1" width="2" x="12" y="11" />
    <rect height="1" width="2" x="11" y="12" />
    <rect height="1" width="2" x="10" y="13" />
  </svg>
);
