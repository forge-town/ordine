import { execFile } from "node:child_process";
import { appendFile, readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

export type BumpKind = "patch" | "minor" | "major";
export type ReleaseChannel = "stable" | "preview";

export type SemverCore = {
  major: number;
  minor: number;
  patch: number;
};

export type ParsedSemver = SemverCore & {
  prerelease: string | null;
  tag: string;
};

export type ResolveReleaseInput = {
  channel: ReleaseChannel;
  existingTags: readonly string[];
  headTags: readonly string[];
  rootVersion: string;
  bump?: BumpKind;
  explicitTag?: string;
  commitSha?: string;
  releaseDate?: string;
};

export type ResolvedRelease = {
  tag: string;
  previousTag: string | null;
  alreadyTagged: boolean;
  isPrerelease: boolean;
};

export type AutoReleaseError = {
  message: string;
  cause?: unknown;
};

type OkResult<T> = {
  readonly ok: true;
  readonly value: T;
  isOk(): this is OkResult<T>;
  isErr(): this is ErrResult<never>;
};

type ErrResult<E> = {
  readonly ok: false;
  readonly error: E;
  isOk(): this is OkResult<never>;
  isErr(): this is ErrResult<E>;
};

export type ReleaseResult<T, E = AutoReleaseError> = OkResult<T> | ErrResult<E>;

const ok = <T>(value: T): OkResult<T> => ({
  ok: true,
  value,
  isOk(): this is OkResult<T> {
    return true;
  },
  isErr(): this is ErrResult<never> {
    return false;
  },
});

const err = <E>(error: E): ErrResult<E> => ({
  ok: false,
  error,
  isOk(): this is OkResult<never> {
    return false;
  },
  isErr(): this is ErrResult<E> {
    return true;
  },
});

const execFileAsync = promisify(execFile);

const TAG_PATTERN =
  /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z]+(?:[.-][0-9A-Za-z]+)*))?$/;
const VERSION_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z]+(?:[.-][0-9A-Za-z]+)*))?$/;
const DATE_PATTERN = /^\d{8}$/;
const SHORT_SHA_PATTERN = /^[0-9a-f]{7,40}$/i;

const fromPromise = <T>(
  promise: Promise<T>,
  message: string,
): Promise<ReleaseResult<T, AutoReleaseError>> =>
  promise.then(
    (value) => ok(value),
    (error: unknown) => err({ message, cause: error }),
  );

const parseJsonAsync = (content: string): Promise<ReleaseResult<unknown, AutoReleaseError>> =>
  fromPromise(
    Promise.resolve().then(() => JSON.parse(content) as unknown),
    "Failed to parse package.json",
  );

export const parseSemverTag = (tag: string): ParsedSemver | null => {
  const match = TAG_PATTERN.exec(tag.trim());
  if (!match) return null;

  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (
    !Number.isSafeInteger(major) ||
    !Number.isSafeInteger(minor) ||
    !Number.isSafeInteger(patch)
  ) {
    return null;
  }

  return {
    major,
    minor,
    patch,
    prerelease: match[4] ?? null,
    tag: tag.trim(),
  };
};

export const parseSemverVersion = (version: string): ParsedSemver | null => {
  const match = VERSION_PATTERN.exec(version.trim());
  if (!match) return null;

  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (
    !Number.isSafeInteger(major) ||
    !Number.isSafeInteger(minor) ||
    !Number.isSafeInteger(patch)
  ) {
    return null;
  }

  return {
    major,
    minor,
    patch,
    prerelease: match[4] ?? null,
    tag: `v${version.trim()}`,
  };
};

export const compareSemverCore = (a: SemverCore, b: SemverCore): number => {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;

  return a.patch - b.patch;
};

const comparePrereleaseIdentifier = (a: string, b: string): number => {
  const aIsNum = /^\d+$/.test(a);
  const bIsNum = /^\d+$/.test(b);
  if (aIsNum && bIsNum) return Number(a) - Number(b);
  if (aIsNum) return -1;
  if (bIsNum) return 1;

  return a.localeCompare(b);
};

export const compareSemver = (a: ParsedSemver, b: ParsedSemver): number => {
  const coreDiff = compareSemverCore(a, b);
  if (coreDiff !== 0) return coreDiff;
  if (a.prerelease === b.prerelease) return 0;
  if (a.prerelease === null) return 1;
  if (b.prerelease === null) return -1;

  const aParts = a.prerelease.split(".");
  const bParts = b.prerelease.split(".");
  const len = Math.max(aParts.length, bParts.length);

  const firstDiff = Array.from({ length: len }, (_, i) => {
    const left = aParts[i];
    const right = bParts[i];
    if (left === undefined) return -1;
    if (right === undefined) return 1;

    return comparePrereleaseIdentifier(left, right);
  }).find((diff) => diff !== 0);

  return firstDiff ?? 0;
};

const maxCore = (items: readonly SemverCore[]): SemverCore | null =>
  items.reduce<SemverCore | null>((best, candidate) => {
    if (!best) return candidate;

    return compareSemverCore(candidate, best) > 0 ? candidate : best;
  }, null);

const findPreviousTag = (
  parsedTags: readonly ParsedSemver[],
  target: ParsedSemver,
  preferStableOnly: boolean,
): string | null => {
  const allCandidates = parsedTags.filter((item) => item.tag !== target.tag);
  if (allCandidates.length === 0) return null;

  if (preferStableOnly) {
    const stableCandidates = allCandidates.filter(
      (item) => item.prerelease === null && compareSemverCore(item, target) < 0,
    );
    if (stableCandidates.length > 0) {
      stableCandidates.sort(compareSemver);

      return stableCandidates.at(-1)?.tag ?? null;
    }

    const priorCoreCandidates = allCandidates.filter((item) => compareSemverCore(item, target) < 0);
    if (priorCoreCandidates.length > 0) {
      priorCoreCandidates.sort(compareSemver);

      return priorCoreCandidates.at(-1)?.tag ?? null;
    }
  }

  allCandidates.sort(compareSemver);

  return allCandidates.at(-1)?.tag ?? null;
};

export const parseBumpKind = (raw: string | undefined): ReleaseResult<BumpKind> => {
  const normalized = (raw ?? "patch").trim().toLowerCase();
  if (normalized === "" || normalized === "patch") return ok("patch");
  if (normalized === "minor") return ok("minor");
  if (normalized === "major") return ok("major");

  return err({
    message: `Unsupported bump kind "${raw}". Expected patch, minor, or major.`,
  });
};

export const parseReleaseChannel = (raw: string | undefined): ReleaseResult<ReleaseChannel> => {
  const normalized = (raw ?? "stable").trim().toLowerCase();
  if (normalized === "" || normalized === "stable" || normalized === "main") return ok("stable");
  if (normalized === "preview" || normalized === "develop") return ok("preview");

  return err({
    message: `Unsupported release channel "${raw}". Expected stable (main) or preview (develop).`,
  });
};

const formatDateShanghai = (now: Date): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(now)
    .replaceAll("-", "");

const computeTargetCore = (
  parsedExisting: readonly ParsedSemver[],
  parsedRoot: ParsedSemver,
  bump: BumpKind,
): ReleaseResult<SemverCore> => {
  const stableTags = parsedExisting.filter((item) => item.prerelease === null);
  const highestStable = maxCore(stableTags);
  // Before the first stable vX.Y.Z tag exists, use rootVersion (e.g. 0.0.2-preview.10 -> 0.0.2)
  // rather than develop preview tags targeting the next version (e.g. v0.0.3-preview.20261230.*),
  // so merging develop into main graduates cleanly to v0.0.3 instead of skipping to v0.0.4.
  const baseline: SemverCore =
    highestStable && compareSemverCore(highestStable, parsedRoot) >= 0
      ? highestStable
      : {
          major: parsedRoot.major,
          minor: parsedRoot.minor,
          patch: parsedRoot.patch,
        };

  const isRootAheadOfStable =
    parsedRoot.prerelease === null &&
    (highestStable === null || compareSemverCore(parsedRoot, highestStable) > 0);

  if (bump === "major") {
    if (
      isRootAheadOfStable &&
      (highestStable === null || parsedRoot.major > highestStable.major) &&
      parsedRoot.minor === 0 &&
      parsedRoot.patch === 0
    ) {
      return ok({ major: parsedRoot.major, minor: 0, patch: 0 });
    }

    return ok({ major: baseline.major + 1, minor: 0, patch: 0 });
  }

  if (bump === "minor") {
    if (
      isRootAheadOfStable &&
      (highestStable === null ||
        parsedRoot.major > highestStable.major ||
        parsedRoot.minor > highestStable.minor) &&
      parsedRoot.patch === 0
    ) {
      return ok({ major: parsedRoot.major, minor: parsedRoot.minor, patch: 0 });
    }

    return ok({ major: baseline.major, minor: baseline.minor + 1, patch: 0 });
  }

  // Automatic/default patch bump:
  // If root package.json was manually bumped to a higher stable version (including a minor/major
  // release like 0.1.0 or 1.0.0), use that exact version and do NOT add +1 to patch.
  if (isRootAheadOfStable) {
    return ok({
      major: parsedRoot.major,
      minor: parsedRoot.minor,
      patch: parsedRoot.patch,
    });
  }

  if (baseline.patch >= Number.MAX_SAFE_INTEGER) {
    return err({
      message: "Patch version limit reached; trigger a minor or major release instead.",
    });
  }

  return ok({
    major: baseline.major,
    minor: baseline.minor,
    patch: baseline.patch + 1,
  });
};

export const resolveNextReleaseTag = (
  input: ResolveReleaseInput,
): ReleaseResult<ResolvedRelease> => {
  const bump = input.bump ?? "patch";
  const parsedExisting = input.existingTags
    .map(parseSemverTag)
    .filter((item): item is ParsedSemver => item !== null);
  const parsedHead = input.headTags
    .map(parseSemverTag)
    .filter((item): item is ParsedSemver => item !== null);

  const explicit = input.explicitTag?.trim();
  if (explicit) {
    const parsedExplicit = parseSemverTag(explicit);
    if (!parsedExplicit) {
      return err({
        message: `Invalid explicit release tag "${explicit}". Expected format vX.Y.Z or vX.Y.Z-prerelease.`,
      });
    }

    const isPrerelease = parsedExplicit.prerelease !== null;
    const alreadyOnHead = parsedHead.some((item) => item.tag === parsedExplicit.tag);
    if (alreadyOnHead) {
      return ok({
        tag: parsedExplicit.tag,
        previousTag: findPreviousTag(parsedExisting, parsedExplicit, !isPrerelease),
        alreadyTagged: true,
        isPrerelease,
      });
    }

    const existsElsewhere = parsedExisting.some((item) => item.tag === parsedExplicit.tag);
    if (existsElsewhere) {
      return err({
        message: `Release tag "${parsedExplicit.tag}" already exists on another commit.`,
      });
    }

    return ok({
      tag: parsedExplicit.tag,
      previousTag: findPreviousTag(parsedExisting, parsedExplicit, !isPrerelease),
      alreadyTagged: false,
      isPrerelease,
    });
  }

  const parsedRoot = parseSemverVersion(input.rootVersion);
  if (!parsedRoot) {
    return err({
      message: `Root package.json version "${input.rootVersion}" is not valid SemVer.`,
    });
  }

  if (input.channel === "preview") {
    const headPreviewTags = parsedHead.filter(
      (item) => item.prerelease !== null && item.prerelease.startsWith("preview."),
    );
    if (bump === "patch" && headPreviewTags.length > 0) {
      headPreviewTags.sort(compareSemver);
      const current = headPreviewTags.at(-1);
      if (!current) {
        return err({ message: "Failed to resolve current HEAD preview tag." });
      }

      return ok({
        tag: current.tag,
        previousTag: findPreviousTag(parsedExisting, current, false),
        alreadyTagged: true,
        isPrerelease: true,
      });
    }

    const rawSha = (input.commitSha ?? "").trim();
    if (!SHORT_SHA_PATTERN.test(rawSha)) {
      return err({
        message: `Preview release requires a valid commit SHA; received "${rawSha}".`,
      });
    }
    const shortSha = rawSha.slice(0, 7).toLowerCase();

    const dateStamp = (input.releaseDate ?? formatDateShanghai(new Date())).trim();
    if (!DATE_PATTERN.test(dateStamp)) {
      return err({
        message: `Invalid release date "${dateStamp}". Expected YYYYMMDD.`,
      });
    }

    const targetCoreResult = computeTargetCore(parsedExisting, parsedRoot, bump);
    if (targetCoreResult.isErr()) return err(targetCoreResult.error);
    const core = targetCoreResult.value;
    const previewTag = `v${core.major}.${core.minor}.${core.patch}-preview.${dateStamp}.${shortSha}`;
    const parsedPreview: ParsedSemver = {
      ...core,
      prerelease: `preview.${dateStamp}.${shortSha}`,
      tag: previewTag,
    };

    if (parsedHead.some((item) => item.tag === previewTag)) {
      return ok({
        tag: previewTag,
        previousTag: findPreviousTag(parsedExisting, parsedPreview, false),
        alreadyTagged: true,
        isPrerelease: true,
      });
    }

    if (parsedExisting.some((item) => item.tag === previewTag)) {
      return err({
        message: `Computed preview tag "${previewTag}" already exists on another commit.`,
      });
    }

    return ok({
      tag: previewTag,
      previousTag: findPreviousTag(parsedExisting, parsedPreview, false),
      alreadyTagged: false,
      isPrerelease: true,
    });
  }

  // Stable release on main:
  // For automatic patch releases, if HEAD already carries a stable tag (for example a manual minor
  // or major release tag like v0.1.0 / v1.0.0, or a workflow re-run), reuse it and never auto-bump patch.
  const headStableTags = parsedHead.filter((item) => item.prerelease === null);
  if (bump === "patch" && headStableTags.length > 0) {
    headStableTags.sort(compareSemver);
    const current = headStableTags.at(-1);
    if (!current) {
      return err({ message: "Failed to resolve current HEAD release tag." });
    }

    return ok({
      tag: current.tag,
      previousTag: findPreviousTag(parsedExisting, current, true),
      alreadyTagged: true,
      isPrerelease: false,
    });
  }

  const nextCoreResult = computeTargetCore(parsedExisting, parsedRoot, bump);
  if (nextCoreResult.isErr()) return err(nextCoreResult.error);
  const nextCore = nextCoreResult.value;
  const nextTag = `v${nextCore.major}.${nextCore.minor}.${nextCore.patch}`;
  const parsedNext: ParsedSemver = {
    ...nextCore,
    prerelease: null,
    tag: nextTag,
  };

  if (parsedHead.some((item) => item.tag === nextTag)) {
    return ok({
      tag: nextTag,
      previousTag: findPreviousTag(parsedExisting, parsedNext, true),
      alreadyTagged: true,
      isPrerelease: false,
    });
  }

  if (parsedExisting.some((item) => item.tag === nextTag)) {
    return err({
      message: `Computed release tag "${nextTag}" already exists.`,
    });
  }

  return ok({
    tag: nextTag,
    previousTag: findPreviousTag(parsedExisting, parsedNext, true),
    alreadyTagged: false,
    isPrerelease: false,
  });
};

const runGit = async (args: string[]): Promise<ReleaseResult<string>> => {
  const result = await fromPromise(
    execFileAsync("git", args, { encoding: "utf8" }),
    `git ${args.join(" ")} failed`,
  );
  if (result.isErr()) return err(result.error);

  return ok(String(result.value.stdout).trim());
};

const readRootVersion = async (): Promise<ReleaseResult<string>> => {
  const contentResult = await fromPromise(
    readFile("package.json", "utf8"),
    "Failed to read package.json",
  );
  if (contentResult.isErr()) return err(contentResult.error);

  const jsonResult = await parseJsonAsync(contentResult.value);
  if (jsonResult.isErr()) return err(jsonResult.error);

  const json = jsonResult.value;
  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    return err({ message: "Root package.json is not a JSON object." });
  }
  const version = (json as { version?: unknown }).version;
  if (typeof version !== "string" || version.trim().length === 0) {
    return err({ message: "Root package.json must define a version string." });
  }

  return ok(version.trim());
};

const splitLines = (output: string): string[] =>
  output
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

const runCli = async (): Promise<ReleaseResult<ResolvedRelease>> => {
  const channelResult = parseReleaseChannel(process.env.RELEASE_CHANNEL);
  if (channelResult.isErr()) return err(channelResult.error);

  const bumpResult = parseBumpKind(process.env.RELEASE_BUMP);
  if (bumpResult.isErr()) return err(bumpResult.error);

  const rootVersionResult = await readRootVersion();
  if (rootVersionResult.isErr()) return err(rootVersionResult.error);

  const existingTagsResult = await runGit(["tag", "--list", "v*"]);
  if (existingTagsResult.isErr()) return err(existingTagsResult.error);

  const headTagsResult = await runGit(["tag", "--points-at", "HEAD", "--list", "v*"]);
  if (headTagsResult.isErr()) return err(headTagsResult.error);

  const headShaResult = await runGit(["rev-parse", "HEAD"]);
  if (headShaResult.isErr()) return err(headShaResult.error);

  const resolved = resolveNextReleaseTag({
    channel: channelResult.value,
    existingTags: splitLines(existingTagsResult.value),
    headTags: splitLines(headTagsResult.value),
    rootVersion: rootVersionResult.value,
    bump: bumpResult.value,
    explicitTag: process.env.RELEASE_EXPLICIT_TAG,
    commitSha: process.env.RELEASE_COMMIT_SHA || headShaResult.value,
    releaseDate: process.env.RELEASE_DATE,
  });
  if (resolved.isErr()) return err(resolved.error);

  const outputPath = process.env.GITHUB_OUTPUT;
  const isDryRun = process.env.RELEASE_DRY_RUN === "true";
  if (outputPath && !isDryRun) {
    const lines = [
      `tag=${resolved.value.tag}`,
      `previous_tag=${resolved.value.previousTag ?? ""}`,
      `already_tagged=${resolved.value.alreadyTagged ? "true" : "false"}`,
      `is_prerelease=${resolved.value.isPrerelease ? "true" : "false"}`,
      "",
    ].join("\n");
    const writeResult = await fromPromise(
      appendFile(outputPath, lines, "utf8"),
      "Failed to write GITHUB_OUTPUT",
    );
    if (writeResult.isErr()) return err(writeResult.error);
  }

  console.log(
    JSON.stringify({
      channel: channelResult.value,
      tag: resolved.value.tag,
      previousTag: resolved.value.previousTag,
      alreadyTagged: resolved.value.alreadyTagged,
      isPrerelease: resolved.value.isPrerelease,
    }),
  );

  return ok(resolved.value);
};

const isDirectExecution =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  const result = await runCli();
  if (result.isErr()) {
    console.error(result.error.message);
    if (result.error.cause !== undefined) {
      console.error(String(result.error.cause));
    }
    process.exitCode = 1;
  }
}
