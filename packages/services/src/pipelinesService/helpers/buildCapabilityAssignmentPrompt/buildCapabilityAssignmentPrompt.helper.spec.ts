import { describe, expect, it } from "vitest";

import { CAPABILITY_ASSIGNMENT_SYSTEM_PROMPT } from "./buildCapabilityAssignmentPrompt.helper";

describe("capability assignment", () => {
  it("requires generated artifact-transform prompts to preserve the complete result", () => {
    expect(CAPABILITY_ASSIGNMENT_SYSTEM_PROMPT).toContain(
      "Each operation receives only its immediate parent output",
    );
    expect(CAPABILITY_ASSIGNMENT_SYSTEM_PROMPT).toContain("complete resulting artifact");
  });
});
