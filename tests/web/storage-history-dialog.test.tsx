// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { StorageHistoryDialog } from "../../apps/web/app/_components/StorageHistoryDialog";
import {
  fileVersions,
  historyStorage,
  trashedFiles,
} from "../../apps/web/stories/_components/storageHistoryFixtures";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  close: vi.fn(),
  history: vi.fn(),
  restore: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock("next-i18next/client", () => ({
  useT: () => ({ t: (key: string) => key, i18n: { language: "de" } }),
}));
vi.mock("../../apps/web/app/_actions/storageHistory", () => ({
  storageHistory: mocks.history,
}));
vi.mock("../../apps/web/app/_actions/storageRestore", () => ({
  storageRestore: mocks.restore,
}));

afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.history.mockResolvedValue({ data: { entries: fileVersions } });
});
const path = fileVersions[0]!.path;
function open(file?: string) {
  render(
    <StorageHistoryDialog
      storage={historyStorage}
      path={file}
      onClose={mocks.close}
    />,
  );
}
const clickRestore = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "labelRestore" }));
};

it("displays people and agents, protects the current version and reloads after confirmation", async () => {
  mocks.restore.mockResolvedValueOnce({ data: { path } });
  open(path);
  expect(await screen.findByText("Anna König")).toBeTruthy();
  expect(screen.getByText("Redaktion")).toBeTruthy();
  expect(screen.getByText("Milan Lang")).toBeTruthy();
  expect(screen.getByText("labelCurrent")).toBeTruthy();
  await clickRestore();
  expect(mocks.restore).not.toHaveBeenCalled();
  expect(screen.getByText("descriptionConfirmVersion")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "labelCancel" }));
  expect(mocks.restore).not.toHaveBeenCalled();
  await clickRestore();
  await clickRestore();
  await screen.findByText("descriptionRestored");
  expect(mocks.restore).toHaveBeenCalledWith({
    storage: historyStorage,
    path,
    id: fileVersions[1]!.id,
  });
  expect(mocks.history).toHaveBeenCalledTimes(2);
  expect(mocks.refresh).toHaveBeenCalledOnce();
});

it("shows trash paths and expiry, reports collisions and handles index queue failures", async () => {
  mocks.history
    .mockResolvedValueOnce({ data: { entries: [trashedFiles[0]] } })
    .mockResolvedValueOnce({ data: { entries: [] } });
  mocks.restore
    .mockResolvedValueOnce({ data: { path, conflict: true } })
    .mockResolvedValueOnce({ data: { path, indexQueued: false } });
  open();
  expect(await screen.findByText(path)).toBeTruthy();
  expect(screen.getByText("descriptionExpires")).toBeTruthy();
  expect(mocks.history).toHaveBeenCalledWith({
    storage: historyStorage,
    path: undefined,
  });
  await clickRestore();
  expect(screen.getByText("descriptionConfirmTrash")).toBeTruthy();
  await clickRestore();
  expect((await screen.findByRole("alert")).textContent).toBe("errorCollision");
  expect(mocks.refresh).not.toHaveBeenCalled();
  await clickRestore();
  await screen.findByText("labelTrashEmpty");
  expect(screen.getByText("descriptionIndexFailed")).toBeTruthy();
  expect(mocks.restore).toHaveBeenCalledWith({
    storage: historyStorage,
    path,
    id: trashedFiles[0]!.id,
  });
});

it("keeps the selection on errors and prevents duplicate restores or dismissal while pending", async () => {
  const pending = Promise.withResolvers<unknown>();
  mocks.restore
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ data: { path, conflict: true } });
  open(path);
  await clickRestore();
  await clickRestore();
  const button = screen.getByRole("button", {
    name: "labelRestore",
  }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  fireEvent.click(button);
  expect(mocks.restore).toHaveBeenCalledOnce();
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(mocks.close).not.toHaveBeenCalled();
  await act(async () => pending.resolve({ serverError: "sensitive detail" }));
  expect((await screen.findByRole("alert")).textContent).toBe("errorRestore");
  await clickRestore();
  await screen.findByText("errorConflict");
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it("offers retry on load failure and an empty state when no history exists", async () => {
  mocks.history
    .mockResolvedValueOnce({ serverError: "details" })
    .mockResolvedValueOnce({ data: { entries: [] } });
  open(path);
  expect((await screen.findByRole("alert")).textContent).toBe("errorLoad");
  fireEvent.click(screen.getByRole("button", { name: "labelRetry" }));
  await screen.findByText("labelHistoryEmpty");
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  await waitFor(() => expect(mocks.close).toHaveBeenCalledOnce());
});

it("filters a long trash list and preserves the original folder when restoring", async () => {
  const entries = Array.from({ length: 10 }, (_, index) => ({
    ...trashedFiles[0]!,
    id: String(index),
    userName: null,
    path: `Ordner/${index}.txt`,
  }));
  mocks.history.mockResolvedValueOnce({ data: { entries } });
  open();
  expect(await screen.findAllByText("labelUnknownUser")).toHaveLength(10);
  const input = screen.getByRole("searchbox");
  fireEvent.change(input, { target: { value: "zzzzzzzzzzzzz" } });
  await screen.findByText("labelNoResults");
  fireEvent.change(input, { target: { value: "9" } });
  await clickRestore();
  expect(screen.getByText("Ordner/9.txt")).toBeTruthy();
});
