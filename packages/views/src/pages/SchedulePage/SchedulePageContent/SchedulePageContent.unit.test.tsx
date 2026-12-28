import type * as RefineCore from "@refinedev/core";
import i18n from "i18next";
import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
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
    result: {
      data:
        resource === "routines"
          ? fixtures.routines
          : resource === "pipelines"
            ? [{ id: "p1", name: "Weekly" }]
            : [],
    },
  }),
}));

describe("SchedulePageContent", () => {
  afterEach(async () => {
    fixtures.routines = [];
    await i18n.changeLanguage("en");
  });

  it("formats calendar headers and week offsets in the app language", async () => {
    await i18n.changeLanguage("zh");
    render(<SchedulePageContent />);

    expect(screen.getByText("周一")).toBeInTheDocument();
    expect(screen.getByText(/月.*日 – .*月.*日/)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("jobs-calendar-next"));
    expect(screen.getByText("+1 周")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("jobs-calendar-today"));
    expect(screen.getByText("本周")).toBeInTheDocument();
  });

  it("renders the empty state with a new-routine action", async () => {
    render(<SchedulePageContent />);

    expect(await screen.findByRole("heading", { name: "Schedule" })).toBeInTheDocument();
    expect(screen.getByTestId("schedule-new-routine")).toBeInTheDocument();
    expect(await screen.findByText("No routines yet")).toBeInTheDocument();
  });

  it("hides schedules from another workspace", () => {
    fixtures.routines = [{ id: "r2", name: "Outside", pipelineId: "p2" }];
    render(<SchedulePageContent />);
    expect(screen.queryByText("Outside")).not.toBeInTheDocument();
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
