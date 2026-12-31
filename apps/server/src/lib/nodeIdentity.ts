import { hostname } from "node:os";

const sanitizeNodeName = (value: string): string =>
  value
    .trim()
    .replace(/\.local$/iu, "")
    .slice(0, 64);

export const resolveLocalNodeDisplayName = (): string => {
  const explicit =
    process.env.ORDINE_NODE_NAME?.trim() || process.env.ORDINE_RELAY_NODE_ID?.trim() || "";
  if (explicit) return sanitizeNodeName(explicit);

  const host = sanitizeNodeName(hostname());

  return host || "ordine-node";
};
