// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Activity } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { StorageFilePreview } from "../../apps/web/app/_components/StorageFilePreview";
import { FILE_READING_WIDTH_KEY } from "../../apps/web/app/_components/useFileViewPreferences";
import { loadStorageFile } from "../../apps/web/app/_models/loadStorageFile";
import type { StorageSession } from "@schornio/aibox-package-database/storage/_utils/StorageSession";

const stub = vi.hoisted(() => ({
  save: vi.fn(),
  params: new URLSearchParams(),
  original: vi.fn(),
  processed: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => stub.params,
  useRouter: () => ({ refresh: stub.refresh }),
}));
vi.mock("next/link", () => ({
  default: ({ children, href, onNavigate, ...props }: any) => (
    <a href={href} onClick={onNavigate} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("next-i18next/client", () => ({
  useT: () => ({ t: (key: string) => key, i18n: { language: "de" } }),
}));
vi.mock("../../apps/web/app/_actions/storageUpdateFileText", () => ({
  storageUpdateFileText: stub.save,
}));
vi.mock("@schornio/aibox-package-database/storage/getDocumentContent", () => ({
  getDocumentContent: stub.processed,
}));
vi.mock("@schornio/aibox-package-database/storage/getDocumentBlob", () => ({
  getDocumentBlob: stub.original,
}));
vi.mock("../../apps/web/app/_components/StorageHtmlFrame", () => ({
  StorageHtmlFrame: ({ path }: any) => <iframe title={path} />,
}));
vi.mock("../../apps/web/app/_components/StorageFileActions", () => ({
  StorageFileActions: () => null,
}));
vi.mock("../../apps/web/app/_components/StorageHistoryDialog", () => ({
  StorageFileHistory: ({ path, dirty }: any) => (
    <div>
      Versions {path} {dirty ? "locked" : "available"}
    </div>
  ),
}));
vi.mock("../../apps/web/app/_components/StorageMediaPreview", () => ({
  StorageMediaPreview: () => <div>Player</div>,
}));
vi.mock(
  "../../apps/web/app/_components/transcription/StorageFilePreviewTranscription",
  () => ({ StorageFilePreviewTranscription: () => <div>Transcript</div> }),
);
vi.mock("../../apps/web/app/_components/StorageFilePreviewMarkdown", () => ({
  StorageFilePreviewMarkdown: () => null,
}));
vi.mock("@schornio/aibox-package-ui/components/markdown-prose", () => ({
  MarkdownProse: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("@/lib/fileEditor", () => ({
  fileEditor: async () => ({
    saveKey: 1,
    theme: () => "test",
    editor: {
      create: (node: HTMLElement, options: any) => {
        const input = document.createElement("textarea");
        input.value = options.value;
        input.readOnly = options.readOnly;
        node.append(input);
        return {
          onDidChangeModelContent: (listener: () => void) =>
            input.addEventListener("input", listener),
          getValue: () => input.value,
          updateOptions: ({ readOnly }: any) => {
            input.readOnly = readOnly;
          },
          setValue: (value: string) => {
            input.value = value;
          },
          dispose: () => input.remove(),
          addCommand: (_: number, callback: () => void) =>
            input.addEventListener("keydown", (event) => {
              if (event.ctrlKey && event.key === "s") callback();
            }),
        };
      },
    },
  }),
}));

const storage = {
  type: "documentRepository",
  workspaceId: "workspace",
  documentRepositoryId: "repo",
} as const;
const file = (path: string) => ({
  file: true as const,
  path,
  name: path.split("/").at(-1)!,
  size: 40,
  type: "",
  createdAtISO: "",
  updatedAtISO: "",
});
const props = {
  storage,
  canWrite: true,
  detailView: true,
  filesOnly: true,
  source: "before",
  fileContent: { type: "markdown" as const, current: "# Extract" },
  fileObject: file("note.txt"),
};
const session = {} as StorageSession;
const button = (name: string) => screen.getByRole("button", { name });
const choose = (name: string) =>
  fireEvent.click(screen.getByRole("tab", { name }));
const field = async () =>
  (await screen.findByRole("textbox")) as HTMLTextAreaElement;
const edit = async (value: string) =>
  fireEvent.input(await field(), { target: { value } });
beforeEach(() => {
  vi.resetAllMocks();
  stub.params = new URLSearchParams();
  stub.processed.mockResolvedValue(props.fileContent);
  stub.original.mockResolvedValue(new Blob(["<h1>Original</h1>"]));
});
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  window.localStorage.removeItem(FILE_READING_WIDTH_KEY);
});

it("offers the editor only for verified content when the extension is unknown", async () => {
  const path = "schedule.ics";
  const content = await loadStorageFile(path, session);
  expect(content.source).toBe("# Extract");
  const view = render(
    <StorageFilePreview {...props} {...content} fileObject={file(path)} />,
  );
  expect((await field()).value).toBe("# Extract");
  view.unmount();
  stub.processed.mockResolvedValue(undefined);
  const binary = await loadStorageFile(path, session);
  expect(binary).toEqual({ fileContent: undefined });
  render(
    <StorageFilePreview
      {...props}
      source={undefined}
      {...binary}
      fileObject={file(path)}
    />,
  );
  expect(screen.queryByRole("tab", { name: "labelSource" })).toBeNull();
  expect(stub.original).not.toHaveBeenCalled();
});
it("uses the original for source edits and the extracted markdown for the model", async () => {
  for (const path of ["a.html", "a.htm", "a.xhtml", "a.svg", "a.csv"]) {
    expect(await loadStorageFile(path, session)).toEqual({
      source: "<h1>Original</h1>",
      fileContent: props.fileContent,
    });
  }
  stub.original.mockClear();
  expect(await loadStorageFile("a.txt", session)).toEqual({
    source: "# Extract",
    fileContent: props.fileContent,
  });
  expect(await loadStorageFile("a.pdf", session)).toEqual({
    fileContent: props.fileContent,
  });
  expect(stub.original).not.toHaveBeenCalled();
  stub.processed.mockResolvedValue(undefined);
  expect((await loadStorageFile("a.htm", session)).source).toContain(
    "Original",
  );
  stub.original.mockResolvedValue(undefined);
  await expect(loadStorageFile("a.htm", session)).rejects.toThrow(
    "FILE_NOT_FOUND",
  );
});
it.each([
  ["labelSource", "source"],
  ["labelMarkdown", "model"],
  ["labelHistory", "history"],
  ["labelPreview", "preview"],
])("reopens %s from the copied address alone", (name, value) => {
  const path = "/app/documents/repo/files/site/index.html";
  const initial = value === "preview" ? "source" : "preview";
  window.history.replaceState(null, "", `${path}?lang=de&view=${initial}#part`);
  stub.params = new URLSearchParams(window.location.search);
  const open = () =>
    render(
      <StorageFilePreview {...props} fileObject={file("site/index.html")} />,
    );
  const first = open();
  choose(name);
  expect(window.location.href).toBe(
    `${window.location.origin}${path}?lang=de&view=${value}#part`,
  );
  first.unmount();
  stub.params = new URLSearchParams(window.location.search);
  open();
  expect(screen.getByRole("tab", { name, selected: true })).toBeTruthy();
});
it.each(["columns", "table", "tiles-small"])(
  "keeps the %s layout and sorting when sharing history and returning to the folder",
  (layout) => {
    const root = "/app/documents/repo/files";
    const query = `view=${layout}&sort=name%3Adesc`;
    window.history.replaceState(null, "", `${root}/index.html?${query}`);
    stub.params = new URLSearchParams(window.location.search);
    const page = () => (
      <StorageFilePreview {...props} fileObject={file("index.html")} />
    );
    const view = render(page());
    choose("labelHistory");
    expect(window.location.search).toBe(`?${query}&tab=history`);
    stub.params = new URLSearchParams(window.location.search);
    view.rerender(page());
    expect(screen.getByText("Versions index.html available")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "labelRoot" }).getAttribute("href"),
    ).toBe(`${root}?${query}&preview=off`);
    stub.params = new URLSearchParams(query);
    view.rerender(page());
    expect(
      screen.getByRole("tab", { name: "labelPreview", selected: true }),
    ).toBeTruthy();
  },
);
it("follows browser navigation without discarding fullscreen or a draft", async () => {
  const page = () => (
    <StorageFilePreview {...props} fileObject={file("index.html")} />
  );
  stub.params.set("view", "edit");
  const view = render(page());
  await edit("draft");
  fireEvent.click(button("labelFullscreen"));
  choose("labelMarkdown");
  stub.params = new URLSearchParams(window.location.search);
  view.rerender(page());
  expect(screen.getByText("# Extract")).toBeTruthy();
  stub.params = new URLSearchParams("view=edit");
  view.rerender(page());
  expect(button("labelExitFullscreen")).toBeTruthy();
  expect((await field()).value).toBe("draft");
});
it("switches between a fresh sandbox, source, read-only extract and history without losing a draft", async () => {
  render(
    <StorageFilePreview {...props} fileObject={file("site/index.html")} />,
  );
  const iframe = screen.getByTitle("site/index.html");
  expect(
    screen.queryByRole("button", { name: "labelReadingWidth" }),
  ).toBeNull();
  fireEvent.click(button("labelReload"));
  expect(screen.getByTitle("site/index.html")).not.toBe(iframe);
  choose("labelSource");
  expect(screen.queryByTitle("site/index.html")).toBeNull();
  expect((await field()).value).toBe("before");
  await edit("draft");
  fireEvent.click(button("labelFullscreen"));
  expect(document.fullscreenElement).toBeFalsy();
  const toolbar = screen.getByRole("tablist").parentElement!;
  expect(toolbar.contains(screen.getByRole("navigation"))).toBe(true);
  expect(toolbar.contains(button("labelSave"))).toBe(true);
  expect(screen.getByRole("link", { name: "site" }).getAttribute("href")).toBe(
    "/app/documents/repo/files/site?preview=off",
  );
  choose("labelMarkdown");
  expect(screen.getByText("# Extract").tagName).toBe("PRE");
  expect(screen.queryByRole("textbox")).toBeNull();
  choose("labelHistory");
  expect(screen.getByText("Versions site/index.html locked")).toBeTruthy();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(button("labelFullscreen")).toBeTruthy();
  choose("labelSource");
  expect((await field()).value).toBe("draft");
  fireEvent.click(button("labelDiscard"));
  await waitFor(async () => expect((await field()).value).toBe("before"));
  expect(stub.save).not.toHaveBeenCalled();
});
it("shares the reading width between text tabs and fullscreen without remounting the editor", async () => {
  const view = render(
    <StorageFilePreview {...props} fileObject={file("notes.md")} />,
  );
  const column = () => view.container.querySelector(".max-w-3xl");
  expect(column()).toBeNull();
  fireEvent.click(button("labelReadingWidth"));
  expect(column()?.textContent).toBe("before");
  choose("labelMarkdown");
  expect(column()?.textContent).toBe("# Extract");
  choose("labelSource");
  const original = await field();
  await edit("unsaved");
  fireEvent.click(button("labelFullscreen"));
  expect(column()?.contains(original)).toBe(true);
  fireEvent.click(button("labelFullWidth"));
  expect(column()).toBeNull();
  expect(await field()).toBe(original);
  expect(original.value).toBe("unsaved");
  choose("labelHistory");
  expect(
    screen.queryByRole("button", { name: "labelReadingWidth" }),
  ).toBeNull();
});
it("remembers both widths across files, storage areas and cached pages", () => {
  const first = (visible: boolean) => (
    <Activity mode={visible ? "visible" : "hidden"}>
      <StorageFilePreview {...props} fileObject={file("notes.md")} />
    </Activity>
  );
  const view = render(first(true));
  fireEvent.click(button("labelReadingWidth"));
  expect(window.localStorage.getItem(FILE_READING_WIDTH_KEY)).toBe("reading");
  view.rerender(first(false));
  const second = render(
    <StorageFilePreview
      {...props}
      fileObject={file("report.pdf")}
      storage={{ type: "activity", agentId: "agent", activityId: "chat" }}
    />,
  );
  expect(second.container.querySelector(".max-w-3xl")?.textContent).toBe(
    "# Extract",
  );
  fireEvent.click(button("labelFullWidth"));
  expect(window.localStorage.getItem(FILE_READING_WIDTH_KEY)).toBe("full");
  second.unmount();
  view.rerender(first(true));
  expect(view.container.querySelector(".max-w-3xl")).toBeNull();
  expect(button("labelReadingWidth")).toBeTruthy();
});
it("picks up a stored width on load and responds to changes from another tab", () => {
  window.localStorage.setItem(FILE_READING_WIDTH_KEY, "reading");
  render(<StorageFilePreview {...props} fileObject={file("notes.md")} />);
  expect(button("labelFullWidth")).toBeTruthy();
  window.localStorage.removeItem(FILE_READING_WIDTH_KEY);
  fireEvent(
    window,
    new StorageEvent("storage", { key: FILE_READING_WIDTH_KEY }),
  );
  expect(button("labelReadingWidth")).toBeTruthy();
});
it("keeps the width switch usable when browser storage is blocked", () => {
  const blocked = vi
    .spyOn(window, "localStorage", "get")
    .mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
  try {
    const view = render(
      <StorageFilePreview {...props} fileObject={file("a.md")} />,
    );
    fireEvent.click(button("labelReadingWidth"));
    view.rerender(<StorageFilePreview {...props} fileObject={file("b.md")} />);
    expect(button("labelFullWidth")).toBeTruthy();
  } finally {
    blocked.mockRestore();
  }
  fireEvent.click(button("labelFullWidth"));
  expect(button("labelReadingWidth")).toBeTruthy();
});
it("reopens a cached index in preview and preserves the source draft", async () => {
  const cached = (visible: boolean) => (
    <Activity mode={visible ? "visible" : "hidden"}>
      <StorageFilePreview {...props} fileObject={file("index.html")} />
    </Activity>
  );
  const view = render(cached(true));
  choose("labelSource");
  await edit("draft");
  fireEvent.click(button("labelFullscreen"));
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  expect(fireEvent.click(screen.getByRole("link", { name: "labelRoot" }))).toBe(
    false,
  );
  expect(confirm).toHaveBeenCalledWith("descriptionLeave");
  confirm.mockRestore();
  view.rerender(cached(false));
  view.rerender(cached(true));
  expect(
    view.container.querySelector('iframe[title="index.html"]'),
  ).toBeTruthy();
  expect(button("labelFullscreen")).toBeTruthy();
  choose("labelSource");
  expect((await field()).value).toBe("draft");
});
it("follows refreshed source after saving and undoing without replacing a draft", async () => {
  stub.save.mockResolvedValue({ data: { status: "saved", indexQueued: true } });
  const view = render(<StorageFilePreview {...props} />);
  await edit("saved");
  fireEvent.click(button("labelSave"));
  await waitFor(() =>
    expect(button("labelDiscard").hasAttribute("disabled")).toBe(true),
  );
  view.rerender(<StorageFilePreview {...props} source="saved" />);
  view.rerender(<StorageFilePreview {...props} source="new" />);
  expect((await field()).value).toBe("new");
  await edit("local changes");
  view.rerender(<StorageFilePreview {...props} source="external" />);
  expect((await field()).value).toBe("local changes");
  await edit("new");
  expect((await field()).value).toBe("external");
});
it("saves with conflict protection, stays in source and supports the keyboard command", async () => {
  stub.save.mockResolvedValue({ data: { status: "saved", indexQueued: true } });
  render(<StorageFilePreview {...props} />);
  await edit("after");
  fireEvent.click(button("labelSave"));
  await waitFor(() =>
    expect(stub.save).toHaveBeenCalledWith({
      storage,
      path: "note.txt",
      text: "after",
      expectedText: "before",
    }),
  );
  await waitFor(() =>
    expect(button("labelSave").hasAttribute("disabled")).toBe(true),
  );
  await edit("again");
  fireEvent.keyDown(await field(), { key: "s", ctrlKey: true });
  await waitFor(() =>
    expect(stub.save).toHaveBeenLastCalledWith({
      storage,
      path: "note.txt",
      text: "again",
      expectedText: "after",
    }),
  );
});
it.each([
  ["conflict", "errorConflict"],
  ["recoveryRequired", "errorRecovery"],
  ["saved", "errorIndex"],
  ["failed", "errorSave"],
])("retains the editor after %s", async (status, message) => {
  stub.save.mockResolvedValue(
    status === "failed"
      ? { serverError: "Denied" }
      : { data: { status, indexQueued: false } },
  );
  render(<StorageFilePreview {...props} />);
  await edit("draft");
  fireEvent.click(button("labelSave"));
  expect(await screen.findByText(message!)).toBeTruthy();
  expect((await field()).value).toBe("draft");
  fireEvent.click(button("labelSave"));
  await waitFor(() => expect(stub.save).toHaveBeenCalledTimes(2));
  expect(stub.save).toHaveBeenLastCalledWith(
    expect.objectContaining({
      expectedText: status === "saved" ? "draft" : "before",
    }),
  );
});
it.each(["report.pdf", "slides.pptx", "report.docx", "sheet.xlsx"])(
  "never makes %s editable, even via legacy links",
  (path) => {
    stub.params.set("view", "edit");
    render(<StorageFilePreview {...props} fileObject={file(path)} />);
    expect(screen.queryByRole("tab", { name: "labelSource" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "labelPreview" })).toBeNull();
    expect(screen.getByText("# Extract")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  },
);
it("presents the original image independently of the extracted text", () => {
  render(<StorageFilePreview {...props} fileObject={file("Photo #1.jpg")} />);
  expect(screen.getByRole("img").getAttribute("src")).toContain(
    "Photo%20%231.jpg",
  );
  choose("labelMarkdown");
  expect(screen.getByText("# Extract")).toBeTruthy();
});
it.each(["recording.webm", "movie.mp4", "voice.ogg"])(
  "starts %s with a player and opens only the transcript on demand",
  (path) => {
    render(
      <StorageFilePreview
        {...props}
        fileContent={{ type: "transcript", segments: [] }}
        fileObject={file(path)}
      />,
    );
    expect(screen.getByText("Player")).toBeTruthy();
    choose("labelTranscript");
    expect(window.location.search).toBe("?view=model");
    expect(screen.queryByText("Player")).toBeNull();
    expect(screen.getByText("Transcript")).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "labelSource" })).toBeNull();
  },
);
it("falls back to the HTML preview when a history link is opened without write access", () => {
  stub.params.set("view", "history");
  render(
    <StorageFilePreview
      {...props}
      canWrite={false}
      fileObject={file("index.html")}
    />,
  );
  expect(
    screen.getByRole("tab", { name: "labelPreview", selected: true }),
  ).toBeTruthy();
  expect(screen.queryByRole("tab", { name: "labelHistory" })).toBeNull();
});
it("limits history to writable repositories and source changes to writers", async () => {
  stub.params.set("view", "history");
  const view = render(<StorageFilePreview {...props} canWrite={false} />);
  expect((await field()).readOnly).toBe(true);
  expect(screen.queryByRole("tab", { name: "labelHistory" })).toBeNull();
  expect(screen.queryByRole("button", { name: "labelSave" })).toBeNull();
  view.rerender(
    <StorageFilePreview
      {...props}
      storage={{ type: "activity", agentId: "agent", activityId: "chat" }}
    />,
  );
  expect(screen.queryByRole("tab", { name: "labelHistory" })).toBeNull();
  view.rerender(<StorageFilePreview {...props} />);
  expect(screen.getByText("Versions note.txt available")).toBeTruthy();
});
it("allows opening new HTML in its source tab before extraction", async () => {
  stub.params.set("view", "source");
  render(
    <StorageFilePreview
      {...props}
      source=""
      fileContent={undefined}
      fileObject={file("new.html")}
    />,
  );
  expect((await field()).value).toBe("");
  choose("labelMarkdown");
  expect(screen.getByText("descriptionPending")).toBeTruthy();
  fireEvent.click(button("labelReload"));
  expect(stub.refresh).toHaveBeenCalled();
});
