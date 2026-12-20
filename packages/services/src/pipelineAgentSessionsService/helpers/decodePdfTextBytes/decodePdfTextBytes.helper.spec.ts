import { describe, expect, it } from "vitest";
import { createDecodePdfTextBytesHelper } from "./decodePdfTextBytes.helper";

describe("decodePdfTextBytes", () => {
  it("retains the planning and attachment boundary", () => {
    const decode = createDecodePdfTextBytesHelper({});
    expect(decode([254, 255, 0, 65, 78, 45])).toBe("A中");
    expect(decode([...new TextEncoder().encode("hello")])).toBe("hello");
  });
});
