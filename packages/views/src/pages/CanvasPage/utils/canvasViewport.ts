export const DEFAULT_CANVAS_VIEWPORT = { x: 0, y: 0, zoom: 1.25 } as const;

export const CANVAS_FIT_VIEW_OPTIONS = {
  padding: 0.16,
  maxZoom: 1,
} as const;

export const formatZoomPercent = (zoom: number) => `${Math.round(zoom * 100)}%`;
