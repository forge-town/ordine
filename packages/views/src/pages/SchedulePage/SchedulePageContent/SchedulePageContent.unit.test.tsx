import type * as RefineCore from "@refinedev/core";
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { render } from "../../../test/test-wrapper";
import { SchedulePageContent } from "./SchedulePageContent";

const fixtures = vi.hoisted(() => ({
  navigate: vi.fn(),
  routines: [] as { id: string; name: string; pipelineId: string }[],
}));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useNavigate: () => fixtures.navigate,
}));

vi.mock("@refinedev/core", async (importOriginal) => ({
  ...(await importOriginal<typeof RefineCore>()),
  useCustom: () => ({
    query: { isLoading: false },
    result: { data: { occurrences: [], timeZone: "UTC", truncated: false } },
  }),
  useList: ({ resource }: { resource: string }) => ({
    query: { isLoading: false, refetch: vi.fn() },
    result: { data: resource === "routines" ? fixtures.routines : [] },
  }),
}));

describe("SchedulePageContent", () => {
  it("renders the empty state with a new-routine action", async () => {
    render(<SchedulePageContent />);

    expect(await screen.findByRole("heading", { name: "Schedule" })).toBeInTheDocument();
    expect(screen.getByTestId("schedule-new-routine")).toBeInTheDocument();
    expect(await screen.findByText("No routines yet")).toBeInTheDocument();
  });

  it("opens the routine's canvas for input review without submitting a legacy run", () => {
    fixtures.routines = [{ id: "r1", name: "Daily", pipelineId: "p1" }];
    render(<SchedulePageContent />);
    fireEvent.click(screen.getByRole("button", { name: "Run in Canvas" }));
    expect(fixtures.navigate).toHaveBeenCalledExactlyOnceWith({
      to: "/canvas",
      search: { id: "p1" },
    });
  });
});
