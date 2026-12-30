import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseBumpKind, parseReleaseChannel, resolveNextReleaseTag } from "./auto-release";

describe("resolveNextReleaseTag (stable / main)", () => {
  it("increments patch from initial preview baseline (v0.0.2-preview.10 -> v0.0.3)", () => {
    const result = resolveNextReleaseTag({
      channel: "stable",
      existingTags: ["v0.0.2-preview.8", "v0.0.2-preview.9", "v0.0.2-preview.10"],
      headTags: [],
      rootVersion: "0.0.2-preview.10",
      bump: "patch",
    });

    assert.equal(result.isOk(), true);
    if (result.isOk()) {
      assert.deepEqual(result.value, {
        tag: "v0.0.3",
        previousTag: "v0.0.2-preview.10",
        alreadyTagged: false,
        isPrerelease: false,
      });
    }
  });

  it("graduates develop previews to the exact upcoming stable patch instead of skipping a version", () => {
    const result = resolveNextReleaseTag({
      channel: "stable",
      existingTags: [
        "v0.0.2-preview.10",
        "v0.0.3-preview.20261230.16a548d",
        "v0.0.3-preview.20261230.9f2c1ab",
      ],
      headTags: [],
      rootVersion: "0.0.2-preview.10",
      bump: "patch",
    });

    assert.equal(result.isOk(), true);
    if (result.isOk()) {
      assert.deepEqual(result.value, {
        tag: "v0.0.3",
        previousTag: "v0.0.2-preview.10",
        alreadyTagged: false,
        isPrerelease: false,
      });
    }

    const next = resolveNextReleaseTag({
      channel: "stable",
      existingTags: ["v0.0.2-preview.10", "v0.0.3", "v0.0.4-preview.20261231.abc1234"],
      headTags: [],
      rootVersion: "0.0.2-preview.10",
      bump: "patch",
    });
    assert.equal(next.isOk(), true);
    if (next.isOk()) {
      assert.deepEqual(next.value, {
        tag: "v0.0.4",
        previousTag: "v0.0.3",
        alreadyTagged: false,
        isPrerelease: false,
      });
    }
  });

  it("does NOT auto-increment patch when HEAD already has a manual minor or major tag", () => {
    const minorAlreadyTagged = resolveNextReleaseTag({
      channel: "stable",
      existingTags: ["v0.0.4", "v0.1.0"],
      headTags: ["v0.1.0"],
      rootVersion: "0.0.2-preview.10",
      bump: "patch",
    });
    assert.equal(minorAlreadyTagged.isOk(), true);
    if (minorAlreadyTagged.isOk()) {
      assert.deepEqual(minorAlreadyTagged.value, {
        tag: "v0.1.0",
        previousTag: "v0.0.4",
        alreadyTagged: true,
        isPrerelease: false,
      });
    }

    const majorAlreadyTagged = resolveNextReleaseTag({
      channel: "stable",
      existingTags: ["v0.1.3", "v1.0.0"],
      headTags: ["v1.0.0"],
      rootVersion: "0.0.2-preview.10",
      bump: "patch",
    });
    assert.equal(majorAlreadyTagged.isOk(), true);
    if (majorAlreadyTagged.isOk()) {
      assert.equal(majorAlreadyTagged.value.tag, "v1.0.0");
      assert.equal(majorAlreadyTagged.value.alreadyTagged, true);
    }
  });

  it("does NOT auto-increment patch when root package.json was manually bumped to minor or major", () => {
    const minorFromPkg = resolveNextReleaseTag({
      channel: "stable",
      existingTags: ["v0.0.3", "v0.0.4"],
      headTags: [],
      rootVersion: "0.1.0",
      bump: "patch",
    });
    assert.equal(minorFromPkg.isOk(), true);
    if (minorFromPkg.isOk()) {
      assert.equal(minorFromPkg.value.tag, "v0.1.0");
      assert.equal(minorFromPkg.value.previousTag, "v0.0.4");
    }

    const majorFromPkg = resolveNextReleaseTag({
      channel: "stable",
      existingTags: ["v0.1.2"],
      headTags: [],
      rootVersion: "1.0.0",
      bump: "patch",
    });
    assert.equal(majorFromPkg.isOk(), true);
    if (majorFromPkg.isOk()) {
      assert.equal(majorFromPkg.value.tag, "v1.0.0");
      assert.equal(majorFromPkg.value.previousTag, "v0.1.2");
    }
  });

  it("supports manual minor/major bump on main without double-bumping or adding patch", () => {
    const minorOnAlreadyPatchTaggedHead = resolveNextReleaseTag({
      channel: "stable",
      existingTags: ["v0.0.4"],
      headTags: ["v0.0.4"],
      rootVersion: "0.0.2-preview.10",
      bump: "minor",
    });
    assert.equal(minorOnAlreadyPatchTaggedHead.isOk(), true);
    if (minorOnAlreadyPatchTaggedHead.isOk()) {
      assert.deepEqual(minorOnAlreadyPatchTaggedHead.value, {
        tag: "v0.1.0",
        previousTag: "v0.0.4",
        alreadyTagged: false,
        isPrerelease: false,
      });
    }

    const minorWithRootAlreadyBumped = resolveNextReleaseTag({
      channel: "stable",
      existingTags: ["v0.0.4"],
      headTags: [],
      rootVersion: "0.1.0",
      bump: "minor",
    });
    assert.equal(minorWithRootAlreadyBumped.isOk(), true);
    if (minorWithRootAlreadyBumped.isOk()) {
      assert.equal(minorWithRootAlreadyBumped.value.tag, "v0.1.0");
    }

    const majorWithRootAlreadyBumped = resolveNextReleaseTag({
      channel: "stable",
      existingTags: ["v0.1.4"],
      headTags: [],
      rootVersion: "1.0.0",
      bump: "major",
    });
    assert.equal(majorWithRootAlreadyBumped.isOk(), true);
    if (majorWithRootAlreadyBumped.isOk()) {
      assert.equal(majorWithRootAlreadyBumped.value.tag, "v1.0.0");
    }
  });

  it("handles explicit tag override and rejects invalid or duplicate tags", () => {
    const okExplicit = resolveNextReleaseTag({
      channel: "stable",
      existingTags: ["v0.0.3"],
      headTags: [],
      rootVersion: "0.0.2-preview.10",
      explicitTag: "v0.2.0",
    });
    assert.equal(okExplicit.isOk(), true);
    if (okExplicit.isOk()) {
      assert.deepEqual(okExplicit.value, {
        tag: "v0.2.0",
        previousTag: "v0.0.3",
        alreadyTagged: false,
        isPrerelease: false,
      });
    }

    const dup = resolveNextReleaseTag({
      channel: "stable",
      existingTags: ["v0.0.3"],
      headTags: [],
      rootVersion: "0.0.2-preview.10",
      explicitTag: "v0.0.3",
    });
    assert.equal(dup.isErr(), true);

    const invalid = resolveNextReleaseTag({
      channel: "stable",
      existingTags: [],
      headTags: [],
      rootVersion: "0.0.2-preview.10",
      explicitTag: "0.0.3",
    });
    assert.equal(invalid.isErr(), true);
  });
});

describe("resolveNextReleaseTag (preview / develop)", () => {
  it("creates v<next>-preview.<YYYYMMDD>.<shortSha> on develop merges", () => {
    const first = resolveNextReleaseTag({
      channel: "preview",
      existingTags: ["v0.0.2-preview.10"],
      headTags: [],
      rootVersion: "0.0.2-preview.10",
      commitSha: "16a548da99999999999999999999999999999999",
      releaseDate: "20261230",
    });

    assert.equal(first.isOk(), true);
    if (first.isOk()) {
      assert.deepEqual(first.value, {
        tag: "v0.0.3-preview.20261230.16a548d",
        previousTag: "v0.0.2-preview.10",
        alreadyTagged: false,
        isPrerelease: true,
      });
    }

    const second = resolveNextReleaseTag({
      channel: "preview",
      existingTags: ["v0.0.2-preview.10", "v0.0.3-preview.20261230.16a548d"],
      headTags: [],
      rootVersion: "0.0.2-preview.10",
      commitSha: "9f2c1ab000000000000000000000000000000000",
      releaseDate: "20261230",
    });

    assert.equal(second.isOk(), true);
    if (second.isOk()) {
      assert.deepEqual(second.value, {
        tag: "v0.0.3-preview.20261230.9f2c1ab",
        previousTag: "v0.0.3-preview.20261230.16a548d",
        alreadyTagged: false,
        isPrerelease: true,
      });
    }
  });

  it("advances preview version after a stable release lands on main", () => {
    const afterStable = resolveNextReleaseTag({
      channel: "preview",
      existingTags: ["v0.0.3-preview.20261230.16a548d", "v0.0.3"],
      headTags: [],
      rootVersion: "0.0.2-preview.10",
      commitSha: "abcdef1234567890abcdef1234567890abcdef12",
      releaseDate: "20261231",
    });

    assert.equal(afterStable.isOk(), true);
    if (afterStable.isOk()) {
      assert.deepEqual(afterStable.value, {
        tag: "v0.0.4-preview.20261231.abcdef1",
        previousTag: "v0.0.3",
        alreadyTagged: false,
        isPrerelease: true,
      });
    }
  });

  it("is idempotent when re-run on the same develop commit", () => {
    const rerun = resolveNextReleaseTag({
      channel: "preview",
      existingTags: ["v0.0.3", "v0.0.4-preview.20261231.abcdef1"],
      headTags: ["v0.0.4-preview.20261231.abcdef1"],
      rootVersion: "0.0.2-preview.10",
      commitSha: "abcdef1234567890abcdef1234567890abcdef12",
      releaseDate: "20261231",
    });

    assert.equal(rerun.isOk(), true);
    if (rerun.isOk()) {
      assert.equal(rerun.value.tag, "v0.0.4-preview.20261231.abcdef1");
      assert.equal(rerun.value.alreadyTagged, true);
      assert.equal(rerun.value.isPrerelease, true);
    }
  });

  it("validates bump and channel parsers", () => {
    assert.equal(parseBumpKind(undefined).isOk(), true);
    assert.equal(parseBumpKind("minor").isOk(), true);
    assert.equal(parseBumpKind("bad").isErr(), true);
    assert.equal(parseReleaseChannel("main").isOk(), true);
    assert.equal(parseReleaseChannel("develop").isOk(), true);
    assert.equal(parseReleaseChannel("preview").isOk(), true);
    assert.equal(parseReleaseChannel("other").isErr(), true);
  });
});
