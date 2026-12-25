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
import {
  StorageFileHistory,
  StorageHistoryDialog,
} from "../../apps/web/app/_components/StorageHistoryDialog";
import {
  FILE_READING_WIDTH_KEY,
  VERSION_DIFF_LAYOUT_KEY,
} from "../../apps/web/app/_components/useFileViewPreferences";
import {
  dashboardVersions,
  fileVersions,
  historyStorage,
  trashedFiles,
} from "../../apps/web/stories/_components/storageHistoryFixtures";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  close: vi.fn(),
  history: vi.fn(),
  compare: vi.fn(),
  loadEditor: vi.fn(),
  restore: vi.fn(),
  restored: vi.fn(),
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
vi.mock("../../apps/web/app/_actions/storageCompareVersions", () => ({
  storageCompareVersions: mocks.compare,
}));
vi.mock("@/lib/fileEditor", () => ({ fileEditor: mocks.loadEditor }));
vi.mock("../../apps/web/app/_actions/storageRestore", () => ({
  storageRestore: mocks.restore,
}));

afterEach(() => {
  cleanup();
  window.localStorage.removeItem(FILE_READING_WIDTH_KEY);
  window.localStorage.removeItem(VERSION_DIFF_LAYOUT_KEY);
});
beforeEach(() => {
  vi.resetAllMocks();
  mocks.history.mockResolvedValue({ data: { entries: fileVersions } });
});
const path = fileVersions[0]!.path;
const fileHistory = (dirty = false, filePath = path) => (
  <StorageFileHistory
    storage={historyStorage}
    path={filePath}
    dirty={dirty}
    onRestored={mocks.restored}
  />
);
const openTrash = () =>
  act(async () =>
    render(
      <StorageHistoryDialog storage={historyStorage} onClose={mocks.close} />,
    ),
  );
const openFile = (dirty = false, filePath = path) =>
  act(async () => render(fileHistory(dirty, filePath)));
const clickRestore = async () => {
  const button = await screen.findByRole("button", { name: "labelRestore" });
  await act(async () => {
    fireEvent.click(button);
  });
};

it("displays people and agents, protects the current version and reloads after confirmation", async () => {
  mocks.restore.mockResolvedValueOnce({ data: { path } });
  await openFile();
  expect(await screen.findByText("Anna König")).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(mocks.history).toHaveBeenCalledWith({ storage: historyStorage, path });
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
  expect(mocks.restored).toHaveBeenCalledOnce();
});

it("shows trash paths and expiry, reports collisions and handles index queue failures", async () => {
  mocks.history
    .mockResolvedValueOnce({ data: { entries: [trashedFiles[0]] } })
    .mockResolvedValueOnce({ data: { entries: [] } });
  mocks.restore
    .mockResolvedValueOnce({ data: { path, conflict: true } })
    .mockResolvedValueOnce({ data: { path, indexQueued: false } });
  await openTrash();
  expect(await screen.findByText(path)).toBeTruthy();
  expect(screen.queryByText("labelCompare")).toBeNull();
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

async function click(name: string) {
  const button = await screen.findByRole("button", { name });
  await act(async () => {
    fireEvent.click(button);
  });
}

function mockDiffEditor() {
  const disposeModel = vi.fn();
  const colorizeModelLine = vi.fn();
  const createModel = vi.fn((text: string) => ({
    text,
    getLineCount: () => text.split("\n").length,
    dispose: disposeModel,
  }));
  let updated: () => void;
  const diff = {
    dispose: vi.fn(),
    goToDiff: vi.fn(),
    updateOptions: vi.fn(),
    onDidUpdateDiff: (listener: () => void) => {
      updated = listener;
    },
    getLineChanges: () => [
      {
        originalStartLineNumber: 1,
        originalEndLineNumber: 1,
        modifiedStartLineNumber: 1,
        modifiedEndLineNumber: 1,
      },
      {
        originalStartLineNumber: 2,
        originalEndLineNumber: 0,
        modifiedStartLineNumber: 3,
        modifiedEndLineNumber: 4,
      },
      {
        originalStartLineNumber: 4,
        originalEndLineNumber: 4,
        modifiedStartLineNumber: 5,
        modifiedEndLineNumber: 0,
      },
    ],
    setModel: vi.fn((_model: unknown) => updated()),
    getModel: () => diff.setModel.mock.lastCall![0],
  };
  const createDiffEditor = vi.fn(() => diff);
  mocks.loadEditor.mockResolvedValue({
    editor: {
      colorizeModelLine,
      createDiffEditor,
      createModel,
      setTheme: vi.fn(),
    },
    language: "markdown",
    theme: () => "one-light",
  });
  const before = "Old\n2\n3\n4";
  const after = "New\n2\nA\nB\n3";
  mocks.compare.mockResolvedValue({ data: { kind: "source", before, after } });
  return {
    before,
    after,
    colorizeModelLine,
    createDiffEditor,
    diff,
    disposeModel,
  };
}

it("compares saved text, counts changed lines and switches layout without reloading or touching drafts", async () => {
  const {
    before,
    after,
    colorizeModelLine,
    createDiffEditor,
    diff,
    disposeModel,
  } = mockDiffEditor();
  await openFile(true);
  await click("labelCompare");
  await screen.findByTitle("labelAdded");
  expect(screen.getByText("descriptionSavedOnly")).toBeTruthy();
  expect(mocks.compare).toHaveBeenCalledWith({
    storage: historyStorage,
    path,
    currentCreatedAtISO: fileVersions[0]!.createdAtISO,
    fromId: fileVersions[1]!.id,
    toId: fileVersions[0]!.id,
  });
  expect(mocks.loadEditor).toHaveBeenCalledWith(path);
  expect(createDiffEditor).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      readOnly: true,
      originalEditable: false,
      ignoreTrimWhitespace: false,
      renderSideBySide: true,
    }),
  );
  expect(diff.setModel).toHaveBeenCalledWith({
    original: expect.objectContaining({ text: before }),
    modified: expect.objectContaining({ text: after }),
  });
  expect(colorizeModelLine).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ text: before }),
    4,
  );
  expect(colorizeModelLine).toHaveBeenCalledBefore(diff.setModel);
  expect(screen.getByTitle("labelAdded").textContent).toContain("+3");
  expect(screen.getByTitle("labelRemoved").textContent).toContain("−2");
  await click("labelNext");
  await click("labelPrevious");
  expect(diff.goToDiff.mock.calls).toEqual([["next"], ["previous"]]);
  await click("labelInline");
  expect(diff.updateOptions).toHaveBeenLastCalledWith({
    renderSideBySide: false,
  });
  await click("labelSplit");
  expect(diff.updateOptions).toHaveBeenLastCalledWith({
    renderSideBySide: true,
  });
  expect(mocks.compare).toHaveBeenCalledOnce();
  await click("labelBack");
  expect(screen.getByText("descriptionDirty")).toBeTruthy();
  expect(mocks.restore).not.toHaveBeenCalled();
  expect(mocks.restored).not.toHaveBeenCalled();
  expect(diff.dispose).toHaveBeenCalledOnce();
  expect(disposeModel).toHaveBeenCalledTimes(2);
});

it("keeps tokenization asynchronous for large comparisons", async () => {
  const { colorizeModelLine } = mockDiffEditor();
  mocks.compare.mockResolvedValue({
    data: { kind: "source", before: "long line\n".repeat(2000), after: "new" },
  });
  await openFile();
  await click("labelCompare");
  await screen.findByTitle("labelAdded");
  expect(colorizeModelLine).not.toHaveBeenCalled();
});

it("remembers the diff layout when reopening comparisons across files independently of reading width", async () => {
  const { createDiffEditor } = mockDiffEditor();
  async function openComparison(renderSideBySide: boolean) {
    await click("labelCompare");
    await screen.findByTitle("labelAdded");
    expect(createDiffEditor).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ renderSideBySide }),
    );
  }
  window.localStorage.setItem(FILE_READING_WIDTH_KEY, "reading");
  const view = await openFile();
  await openComparison(true);
  await click("labelInline");
  expect(window.localStorage.getItem(VERSION_DIFF_LAYOUT_KEY)).toBe("inline");
  expect(window.localStorage.getItem(FILE_READING_WIDTH_KEY)).toBe("reading");
  await click("labelBack");
  await openComparison(false);
  view.unmount();

  const otherPath = dashboardVersions[0]!.path;
  mocks.history.mockResolvedValueOnce({
    data: { entries: dashboardVersions.slice(0, 2) },
  });
  await openFile(false, otherPath);
  await openComparison(false);
  expect(mocks.loadEditor).toHaveBeenLastCalledWith(otherPath);
  await click("labelSplit");
  expect(window.localStorage.getItem(VERSION_DIFF_LAYOUT_KEY)).toBe("split");
  expect(window.localStorage.getItem(FILE_READING_WIDTH_KEY)).toBe("reading");
  await click("labelBack");
  await openComparison(true);
});

it("updates the open diff on layout changes in another tab without reloading the comparison", async () => {
  const { createDiffEditor, diff } = mockDiffEditor();
  window.localStorage.setItem(VERSION_DIFF_LAYOUT_KEY, "inline");
  await openFile();
  await click("labelCompare");
  await screen.findByTitle("labelAdded");
  expect(screen.getByRole("button", { name: "labelSplit" })).toBeTruthy();
  window.localStorage.setItem(FILE_READING_WIDTH_KEY, "full");
  fireEvent(
    window,
    new StorageEvent("storage", { key: FILE_READING_WIDTH_KEY }),
  );
  expect(screen.getByRole("button", { name: "labelSplit" })).toBeTruthy();
  window.localStorage.removeItem(VERSION_DIFF_LAYOUT_KEY);
  fireEvent(
    window,
    new StorageEvent("storage", { key: VERSION_DIFF_LAYOUT_KEY }),
  );
  expect(screen.getByRole("button", { name: "labelInline" })).toBeTruthy();
  expect(diff.updateOptions).toHaveBeenLastCalledWith({
    renderSideBySide: true,
  });
  expect(mocks.compare).toHaveBeenCalledOnce();
  expect(createDiffEditor).toHaveBeenCalledOnce();
});

it("discards a late response after swapping sides and skips the editor for equal text", async () => {
  const pending = Promise.withResolvers<unknown>();
  mocks.compare.mockReturnValueOnce(pending.promise).mockResolvedValueOnce({
    data: { kind: "markdown", before: "Same", after: "Same" },
  });
  await openFile();
  await click("labelCompare");
  expect(screen.getByLabelText("labelLoading")).toBeTruthy();
  await click("labelSwap");
  expect(mocks.compare).toHaveBeenLastCalledWith(
    expect.objectContaining({
      fromId: fileVersions[0]!.id,
      toId: fileVersions[1]!.id,
      currentCreatedAtISO: fileVersions[0]!.createdAtISO,
    }),
  );
  await act(async () => pending.resolve({ data: { kind: "unavailable" } }));
  expect(await screen.findByText("descriptionEqual")).toBeTruthy();
  expect(screen.getByText("labelMarkdown")).toBeTruthy();
  expect(screen.queryByText("descriptionUnavailable")).toBeNull();
  expect(mocks.loadEditor).not.toHaveBeenCalled();
});

it("compares two archived versions without sending a current timestamp", async () => {
  mocks.history.mockResolvedValueOnce({
    data: { entries: dashboardVersions.slice(1) },
  });
  mocks.compare.mockResolvedValue({
    data: { kind: "transcript", before: "A", after: "B" },
  });
  mocks.loadEditor.mockRejectedValue(new Error("worker unavailable"));
  await openFile();
  const buttons = await screen.findAllByRole("button", {
    name: "labelCompare",
  });
  fireEvent.click(buttons[1]!);
  expect(await screen.findByText("errorEditor")).toBeTruthy();
  expect(mocks.compare).toHaveBeenCalledWith(
    expect.objectContaining({
      fromId: dashboardVersions[2]!.id,
      toId: dashboardVersions[1]!.id,
      currentCreatedAtISO: undefined,
    }),
  );
  expect(screen.getByText("labelTranscript")).toBeTruthy();
  expect(mocks.loadEditor).toHaveBeenCalledWith("transcript.txt");
});

it("retries a failed comparison and refreshes the history when a version has changed", async () => {
  mocks.compare
    .mockResolvedValueOnce({ serverError: "details" })
    .mockResolvedValueOnce({ data: { kind: "stale" } });
  await openFile();
  await click("labelCompare");
  expect((await screen.findByRole("alert")).textContent).toBe("errorLoad");
  await click("labelRetry");
  expect(await screen.findByText("descriptionStale")).toBeTruthy();
  mocks.history.mockResolvedValueOnce({ data: { entries: [fileVersions[0]] } });
  await click("labelReloadHistory");
  await screen.findByText("labelCurrent");
  expect(screen.queryByText("labelCompare")).toBeNull();
  expect(mocks.history).toHaveBeenCalledTimes(2);
});

it.each([
  ["tooLarge", "descriptionTooLarge"],
  ["unavailable", "descriptionUnavailable"],
])("explains a %s comparison", async (kind, description) => {
  mocks.compare.mockResolvedValue({ data: { kind } });
  await openFile();
  await click("labelCompare");
  expect(await screen.findByText(description)).toBeTruthy();
  expect(mocks.loadEditor).not.toHaveBeenCalled();
});

it("keeps the selection on errors and prevents duplicate restores while pending", async () => {
  const pending = Promise.withResolvers<unknown>();
  mocks.restore
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ data: { path, conflict: true } });
  await openFile();
  await clickRestore();
  await clickRestore();
  const button = screen.getByRole("button", {
    name: "labelRestore",
  }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  fireEvent.click(button);
  expect(mocks.restore).toHaveBeenCalledOnce();
  expect(mocks.restored).not.toHaveBeenCalled();
  await act(async () => pending.resolve({ serverError: "sensitive detail" }));
  expect((await screen.findByRole("alert")).textContent).toBe("errorRestore");
  await clickRestore();
  await screen.findByText("errorConflict");
  expect(mocks.restored).not.toHaveBeenCalled();
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it("offers retry on load failure and an empty state when no history exists", async () => {
  mocks.history
    .mockResolvedValueOnce({ serverError: "details" })
    .mockResolvedValueOnce({ data: { entries: [] } });
  await openFile();
  expect((await screen.findByRole("alert")).textContent).toBe("errorLoad");
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "labelRetry" }));
  });
  await screen.findByText("labelHistoryEmpty");
});

it("filters a long trash list and preserves the original folder when restoring", async () => {
  const entries = Array.from({ length: 10 }, (_, index) => ({
    ...trashedFiles[0]!,
    id: String(index),
    userName: null,
    path: `Ordner/${index}.txt`,
  }));
  mocks.history.mockResolvedValueOnce({ data: { entries } });
  await openTrash();
  expect(await screen.findAllByText("labelUnknownUser")).toHaveLength(10);
  const input = screen.getByRole("searchbox");
  fireEvent.change(input, { target: { value: "zzzzzzzzzzzzz" } });
  await screen.findByText("labelNoResults");
  fireEvent.change(input, { target: { value: "9" } });
  await clickRestore();
  expect(screen.getByText("Ordner/9.txt")).toBeTruthy();
});

it("lets a user browse and filter versions with unsaved edits, while blocking restore until clean", async () => {
  const entries = Array.from({ length: 10 }, (_, index) => ({
    ...fileVersions[1]!,
    id: String(index),
    userName: index === 9 ? "Unique" : "Milan Lang",
  }));
  mocks.history.mockResolvedValueOnce({ data: { entries } });
  const view = await openFile(true);
  expect(await screen.findByText("descriptionDirty")).toBeTruthy();
  expect(await screen.findAllByRole("listitem")).toHaveLength(10);
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "Unique" },
  });
  await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
  const button = screen.getByRole("button", {
    name: "labelRestore",
  }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  fireEvent.click(button);
  expect(screen.queryByText("descriptionConfirmVersion")).toBeNull();
  expect(mocks.restore).not.toHaveBeenCalled();
  view.rerender(fileHistory());
  expect(screen.queryByText("descriptionDirty")).toBeNull();
  await clickRestore();
  expect(screen.getByText("descriptionConfirmVersion")).toBeTruthy();
  view.rerender(fileHistory(true));
  expect(screen.queryByText("descriptionConfirmVersion")).toBeNull();
  expect(mocks.restore).not.toHaveBeenCalled();
});

it("resets the editor even when the file is restored but indexing could not be queued", async () => {
  mocks.restore.mockResolvedValueOnce({ data: { path, indexQueued: false } });
  await openFile();
  await clickRestore();
  await clickRestore();
  await screen.findByText("descriptionIndexFailed");
  expect(mocks.restored).toHaveBeenCalledOnce();
});

it("keeps the trash dialog open during a restore and allows dismissal afterwards", async () => {
  const pending = Promise.withResolvers<unknown>();
  mocks.history.mockResolvedValue({ data: { entries: [trashedFiles[0]] } });
  mocks.restore.mockReturnValueOnce(pending.promise);
  await openTrash();
  await clickRestore();
  await clickRestore();
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(mocks.close).not.toHaveBeenCalled();
  await act(async () => pending.resolve({ data: { path } }));
  await screen.findByText("descriptionRestored");
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  await waitFor(() => expect(mocks.close).toHaveBeenCalledOnce());
});
