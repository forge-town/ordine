const BLOCKED_ENV_KEYS = new Set([
  "PATH",
  "HOME",
  "USER",
  "LOGNAME",
  "SHELL",
  "TMPDIR",
  "TEMP",
  "TMP",
  "NODE_OPTIONS",
  "DATABASE_URL",
  "DESKTOP_MODE",
  "DESKTOP_AUTH_TOKEN",
]);

const BLOCKED_ENV_PREFIXES = ["LD_", "DYLD_", "ORDINE_", "BETTER_AUTH_", "BUN_"];

export const isSafeRuntimeEnvKey = (key: string): boolean => {
  const upper = key.trim().toUpperCase();
  if (!upper || BLOCKED_ENV_KEYS.has(upper)) return false;

  return !BLOCKED_ENV_PREFIXES.some((prefix) => upper.startsWith(prefix));
};

export const filterSafeRuntimeEnv = (
  runtimeEnv: Readonly<Record<string, string>> | undefined,
): Record<string, string> => {
  if (!runtimeEnv) return {};
  const filtered: Record<string, string> = {};
  for (const [key, value] of Object.entries(runtimeEnv)) {
    const trimmedKey = key.trim();
    if (!trimmedKey || !value || !isSafeRuntimeEnvKey(trimmedKey)) continue;
    filtered[trimmedKey] = value;
  }

  return filtered;
};

export const mergeSafeRuntimeEnv = (
  target: Record<string, string>,
  runtimeEnv: Readonly<Record<string, string>> | undefined,
): void => {
  const safe = filterSafeRuntimeEnv(runtimeEnv);
  for (const [key, value] of Object.entries(safe)) {
    target[key] = value;
  }
};
