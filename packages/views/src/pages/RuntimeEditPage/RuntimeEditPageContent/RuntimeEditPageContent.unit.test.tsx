import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { RuntimeEditPageContent } from "./RuntimeEditPageContent";

const runtime = {
  id: "local-codex",
  name: "Codex",
  type: "codex",
  connection: { mode: "local", path: "/custom/bin/codex" },
};
const mocks = vi.hoisted(() => ({ update: vi.fn(), navigate: vi.fn(), sync: vi.fn() }));
vi.mock("@refinedev/core", () => ({
  useOne: () => ({ result: runtime, query: { isLoading: false } }),
  useUpdate: () => ({ mutateAsync: mocks.update }),
  useCustomMutation: () => ({ mutateAsync: mocks.sync }),
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
  useParams: () => ({ runtimeId: runtime.id }),
}));
it("keeps a failed edit and saves the selected runtime without rescanning or losing its custom path", async () => {
  const user = userEvent.setup();
  mocks.update
    .mockRejectedValueOnce(new Error("Update failed"))
    .mockResolvedValueOnce({ data: runtime });
  render(<RuntimeEditPageContent />);
  const name = screen.getByDisplayValue("Codex");
  await user.type(name, " local");
  const save = screen.getByRole("button", { name: "保存" });
  await user.click(save);
  expect(mocks.sync).not.toHaveBeenCalled();
  expect(await screen.findByRole("alert")).toHaveTextContent("Update failed");
  expect(name).toHaveValue("Codex local");
  expect(mocks.navigate).not.toHaveBeenCalled();
  await user.click(save);
  await waitFor(() =>
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/runtimes/$runtimeId",
      params: { runtimeId: runtime.id },
    }),
  );
  expect(mocks.update).toHaveBeenLastCalledWith({
    resource: "agentRuntimes",
    id: runtime.id,
    values: { name: "Codex local", type: runtime.type, connection: runtime.connection },
  });
});
