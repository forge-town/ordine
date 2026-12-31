import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { JsonOutputView } from "./JsonOutputView";
import { parseJsonOutput } from "./parseJsonOutput";

describe("JsonOutputView", () => {
  it("parses raw JSON strings, fenced JSON blocks, and plain objects", () => {
    const fromString = parseJsonOutput('{"ok":true,"count":3}');
    expect(fromString.isJson).toBe(true);
    expect(fromString.formatted).toContain('\n  "ok": true');

    const fromFenced = parseJsonOutput('```json\n{"a":1}\n```');
    expect(fromFenced.isJson).toBe(true);
    expect(fromFenced.formatted).toContain('"a": 1');

    const fromPlainText = parseJsonOutput("plain markdown output");
    expect(fromPlainText.isJson).toBe(false);
  });

  it("toggles between formatted JSON code view and raw JSON using the switch", () => {
    render(<JsonOutputView label="Output" value='{"status":"succeeded","count":2}' />);

    const toggle = screen.getByTestId("json-format-switch");
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("code-block")).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(screen.getByTestId("json-raw-output")).toHaveTextContent(
      '{"status":"succeeded","count":2}',
    );
  });

  it("omits the format switch for non-JSON text", () => {
    render(<JsonOutputView label="Output" value="not json" />);

    expect(screen.queryByTestId("json-format-switch")).not.toBeInTheDocument();
    expect(screen.getByText("not json")).toBeInTheDocument();
  });
});
