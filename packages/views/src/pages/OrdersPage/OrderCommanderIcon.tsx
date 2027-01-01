import { cn } from "@repo/ui/lib/utils";

export interface OrderCommanderIconProps {
  className?: string;
}

export const OrderCommanderIcon = ({ className }: OrderCommanderIconProps) => (
  <span
    aria-hidden="true"
    className={cn(
      "inline-flex size-14 shrink-0 items-center justify-center select-none",
      className,
    )}
    data-testid="order-commander-icon"
  >
    <svg
      className="size-14 text-foreground drop-shadow-[0_1px_1px_rgba(15,23,42,0.06)]"
      fill="none"
      viewBox="-8 -26 176 174"
    >
      {/* Smooth Modern Commander Mobao */}
      <g className="ordine-mark-smooth">
        <g fill="currentColor" fillRule="evenodd">
          <path d="M25 101.35A59 59 0 1 1 138.46 72Q86 106 25 101.35ZM52.12 67.54a8.55 8.55 0 0 1 16.56-4.23l3.6 13.95a8.55 8.55 0 0 1-16.56 4.23ZM90.12 58.54a8.55 8.55 0 0 1 16.56-4.23l3.6 13.95a8.55 8.55 0 0 1-16.56 4.23Z" />
          <path d="M16 85Q-4 105 25 108Q86 113 141 78Q166 59 141 54L137 47C169 45 166 73 139 91Q80 128 20 121Q-18 114 16 85Z" />
          <path d="M46.546 128.598C76.399 127.285 105.994 118.033 135.086 101.131A59 59 0 0 1 46.546 128.598Z" />
        </g>

        <g transform="rotate(-13.3 80 80)">
          <path
            d="M36 28 Q80 18 124 28 Q126 35 117 37 Q80 28 43 37 Q34 35 36 28 Z"
            fill="var(--background)"
          />
          <path d="M42 25 L31 3 Q80 -14 129 3 L118 25 Q80 17 42 25 Z" fill="currentColor" />
          <path d="M42.5 21.5 Q80 13.5 117.5 21.5 L116 26 Q80 18 44 26 Z" fill="#F59E0B" />
          <path
            d="M36 27.5 Q80 18.5 124 27.5 Q125 32.5 117 34 Q80 25.5 43 34 Q35 32.5 36 27.5 Z"
            fill="currentColor"
          />
          <path
            d="M80 -2 L83.2 4.8 L90 8 L83.2 11.2 L80 18 L76.8 11.2 L70 8 L76.8 4.8 Z"
            fill="#FBBF24"
          />
        </g>

        <path
          d="M138 -4 L140.2 1.2 L145.4 3.4 L140.2 5.6 L138 10.8 L135.8 5.6 L130.6 3.4 L135.8 1.2 Z"
          fill="#F59E0B"
        />
      </g>

      {/* Crisp 8-Bit Pixel Commander Mobao */}
      <g
        className="ordine-mark-pixel"
        shapeRendering="crispEdges"
        transform="translate(8 4) scale(4)"
      >
        {/* Pixel Mobao body & ring */}
        <path
          d="M14 7h7v1h-7ZM12 8h3v1h-3ZM20 8h3v1h-3ZM10 9h2v1h-2ZM23 9h2v1h-2ZM9 10h2v1h-2ZM24 10h2v1h-2ZM8 11h2v1h-2ZM25 11h2v1h-2ZM8 12h1v1h-1ZM26 12h6v1h-6ZM7 13h1v1h-1ZM27 13h1v1h-1ZM31 13h3v1h-3ZM7 14h1v1h-1ZM27 14h3v1h-3ZM31 14h3v1h-3ZM6 15h1v1h-1ZM28 15h4v1h-4ZM33 15h1v1h-1ZM6 16h1v1h-1ZM28 16h1v1h-1ZM30 16h4v1h-4ZM6 17h1v1h-1ZM28 17h3v1h-3ZM34 17h1v1h-1ZM5 18h2v1h-2ZM28 18h3v1h-3ZM34 18h1v1h-1ZM3 19h4v1h-4ZM27 19h2v1h-2ZM30 19h1v1h-1ZM34 19h1v1h-1ZM2 20h2v1h-2ZM6 20h1v1h-1ZM25 20h3v1h-3ZM30 20h4v1h-4ZM1 21h2v1h-2ZM5 21h3v1h-3ZM23 21h3v1h-3ZM28 21h3v1h-3ZM1 22h1v1h-1ZM4 22h2v1h-2ZM7 22h1v1h-1ZM20 22h4v1h-4ZM27 22h2v1h-2ZM1 23h4v1h-4ZM8 23h1v1h-1ZM17 23h4v1h-4ZM25 23h3v1h-3ZM1 24h1v1h-1ZM3 24h2v1h-2ZM8 24h2v1h-2ZM13 24h5v1h-5ZM22 24h5v1h-5ZM1 25h1v1h-1ZM4 25h10v1h-10ZM19 25h4v1h-4ZM24 25h2v1h-2ZM1 26h2v1h-2ZM15 26h5v1h-5ZM23 26h2v1h-2ZM2 27h14v1h-14ZM20 27h3v1h-3ZM14 28h7v1h-7Z"
          fill="#111318"
        />
        <path
          d="M15 10h5v1h-5ZM13 11h1v1h-1ZM15 11h7v1h-7ZM11 12h1v1h-1ZM15 12h9v1h-9ZM14 13h10v1h-10ZM13 14h12v1h-12ZM9 15h4v1h-4ZM14 15h7v1h-7ZM22 15h4v1h-4ZM9 16h3v1h-3ZM15 16h5v1h-5ZM23 16h3v1h-3ZM9 17h3v1h-3ZM15 17h5v1h-5ZM23 17h3v1h-3ZM9 18h3v1h-3ZM15 18h5v1h-5ZM23 18h3v1h-3ZM9 19h4v1h-4ZM14 19h7v1h-7ZM22 19h4v1h-4ZM9 20h16v1h-16ZM9 21h1v1h-1ZM12 21h11v1h-11ZM10 22h10v1h-10ZM11 23h6v1h-6ZM12 24h1v1h-1Z"
          fill="#1b1e26"
        />
        <path
          d="M15 9h5v1h-5ZM13 10h2v1h-2ZM20 10h2v1h-2ZM11 11h2v1h-2ZM22 11h2v1h-2ZM10 12h1v1h-1ZM24 12h1v1h-1ZM9 13h2v1h-2ZM24 13h2v1h-2ZM9 14h1v1h-1ZM25 14h1v1h-1ZM8 15h1v1h-1ZM26 15h1v1h-1ZM8 16h1v1h-1ZM26 16h1v1h-1ZM8 17h1v1h-1ZM26 17h1v1h-1ZM8 18h1v1h-1ZM26 18h1v1h-1ZM8 19h1v1h-1ZM26 19h1v1h-1ZM8 20h1v1h-1ZM9 22h1v1h-1ZM10 23h1v1h-1ZM11 24h1v1h-1ZM20 26h1v1h-1Z"
          fill="#3e4554"
        />
        <path
          d="M15 8h5v1h-5ZM12 9h3v1h-3ZM20 9h3v1h-3ZM11 10h2v1h-2ZM22 10h2v1h-2ZM10 11h1v1h-1ZM24 11h1v1h-1ZM9 12h1v1h-1ZM25 12h1v1h-1ZM8 13h1v1h-1ZM12 13h2v1h-2ZM26 13h1v1h-1ZM28 13h3v1h-3ZM8 14h1v1h-1ZM12 14h1v1h-1ZM26 14h1v1h-1ZM30 14h1v1h-1ZM7 15h1v1h-1ZM27 15h1v1h-1ZM7 16h1v1h-1ZM27 16h1v1h-1ZM7 17h1v1h-1ZM27 17h1v1h-1ZM7 18h1v1h-1ZM27 18h1v1h-1ZM7 19h1v1h-1ZM4 20h2v1h-2ZM7 20h1v1h-1ZM3 21h2v1h-2ZM8 21h1v1h-1ZM2 22h2v1h-2ZM8 22h1v1h-1ZM9 23h1v1h-1ZM10 24h1v1h-1ZM23 25h1v1h-1ZM21 26h2v1h-2ZM16 27h4v1h-4Z"
          fill="#7f889b"
        />
        <path
          d="M14 11h1v1h-1ZM12 12h3v1h-3ZM11 13h1v1h-1ZM10 14h2v1h-2ZM31 17h1v1h-1ZM33 17h1v1h-1ZM31 19h1v1h-1ZM33 19h1v1h-1Z"
          fill="#cfd6e4"
        />
        <path
          d="M32 15h1v1h-1ZM29 19h1v1h-1ZM28 20h2v1h-2ZM26 21h2v1h-2ZM24 22h3v1h-3ZM21 23h4v1h-4ZM2 24h1v1h-1ZM18 24h4v1h-4ZM2 25h2v1h-2ZM14 25h5v1h-5ZM3 26h12v1h-12Z"
          fill="#f5f7fb"
        />
        <path
          d="M13 15h1v1h-1ZM21 15h1v1h-1ZM12 16h3v1h-3ZM20 16h3v1h-3ZM12 17h3v1h-3ZM20 17h3v1h-3ZM32 17h1v1h-1ZM12 18h3v1h-3ZM20 18h3v1h-3ZM31 18h3v1h-3ZM13 19h1v1h-1ZM21 19h1v1h-1ZM32 19h1v1h-1Z"
          fill="#ffffff"
        />
        <path d="M10 21h2v1h-2Z" fill="#636c7e" />

        {/* Pixel Officer Cap */}
        <path d="M11 0h13v1h-13ZM9 1h17v1h-17ZM10 2h15v2h-15ZM11 4h13v1h-13Z" fill="#111318" />
        <path d="M12 1h11v2h-11Z" fill="#1b1e26" />
        <path d="M11 4h13v1h-13Z" fill="#f59e0b" />
        <path d="M9 5h17v2h-17Z" fill="#111318" />
        <path d="M10 6h15v1h-15Z" fill="#3e4554" />
        {/* Pixel Gold Star */}
        <path d="M17 1h1v3h-1ZM16 2h3v1h-3Z" fill="#fbbf24" />
        {/* Pixel Sparkle */}
        <path d="M30 2h1v3h-1ZM29 3h3v1h-3Z" fill="#f59e0b" />
      </g>
    </svg>
  </span>
);
