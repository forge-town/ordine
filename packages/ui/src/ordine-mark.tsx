import "./ordine-mark.css";
import { cn } from "./lib/utils";

export const OrdineMark = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    className={cn("ordine-mark", className)}
    data-slot="ordine-mark"
    fill="currentColor"
    viewBox="50 50 156 156"
  >
    <path className="ordine-mark-stem" d="M120 80h16v125.59a78 78 0 0 1-16 0Z" />
    <path
      className="ordine-mark-arc"
      d="M109 52.35a78 78 0 0 0 0 151.3v-16.63a62 62 0 0 1 0-118.04Z"
    />
    <path
      className="ordine-mark-arc"
      d="M147 52.35a78 78 0 0 1 0 151.3v-16.63a62 62 0 0 0 0-118.04Z"
    />
    <path className="ordine-mark-cap" d="M120 50.41a78 78 0 0 1 16 0v16.11a62 62 0 0 0-16 0Z" />
  </svg>
);
