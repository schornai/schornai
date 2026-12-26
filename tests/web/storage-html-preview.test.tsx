// @vitest-environment jsdom
import { client } from "./client-setup";
import { Activity, cloneElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { redirect } from "next/navigation";
import { SidebarProvider } from "@schornio/aibox-package-ui/components/sidebar";
import { createSupabaseServerClient } from "../../apps/web/lib/supabase/createSupabaseServerClient";
import { htmlFile } from "../../apps/web/.storybook/storage-html-preview-fixtures";
import { Folder } from "../../apps/web/app/(main)/app/documents/[documentRepositoryId]/files/_components/Folder";
import { File } from "../../apps/web/app/(main)/app/documents/[documentRepositoryId]/files/_components/File";
import { TabsDocumentRepository } from "../../apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/TabsDocumentRepository";
import { StorageBreadcrumbs } from "../../apps/web/app/_components/StorageBreadcrumbs";
import { StorageViewProvider } from "../../apps/web/app/_components/StorageViewProvider";
import { getRepositoryRootHtmlPreview } from "../../apps/web/app/_models/getRepositoryHtmlPreview";

const mock = vi.hoisted(() => ({
  list: vi.fn(),
  claims: vi.fn(),
}));
vi.mock("@/lib/groupSortView/action", () => ({ savePreferences: vi.fn() }));
vi.mock("@/lib/groupSortView/model", () => ({
  getGroupSortViewPreferences: async () => ({ view: "table" }),
}));
vi.mock("@/lib/supabase/createSupabaseServerClient", () => ({
  createSupabaseServerClient: async () => ({ storage: { from: vi.fn() } }),
}));
vi.mock("../../apps/web/app/_models/getWorkspaceClaims", () => ({
  getWorkspaceClaims: mock.claims,
}));
vi.mock("../../apps/web/app/_models/currentUserConfigFavorites", () => ({
  getCurrentUserConfigFavorites: async () => ({
    version: "favorites-v2",
    favorites: [{ id: "repo", type: "documentRepository" }],
    showInSidebar: false,
  }),
}));
vi.mock("../../apps/web/app/(main)/_actions/updateFavorite", () => ({
  updateFavorite: vi.fn(),
}));
vi.mock("../../apps/web/app/_models/loadStorageFile", () => ({
  loadStorageFile: async () => ({ source: "<html></html>" }),
}));
vi.mock("../../apps/web/app/_components/StorageFilePreview", () => ({
  StorageFilePreview: () => null,
}));
vi.mock("@schornio/aibox-package-database/storage/list", () => ({
  list: mock.list,
}));
vi.mock("../../apps/web/app/_components/StorageContext", () => ({
  StorageContext: (props: React.ComponentProps<typeof StorageViewProvider>) => (
    <StorageViewProvider {...props} />
  ),
}));
vi.mock("../../apps/web/app/_components/FileUploadProvider", () => ({
  useFileUpload: () => ({ uploads: [], progress: 0 }),
}));

const repository = {
  id: "repo",
  name: "Filme",
  workspaceId: "workspace",
  type: "database-v2" as const,
  identifier: "repo",
  description: "",
  htmlPreview: {
    autoOpen: true,
    startFiles: ["first.html", "start #1.htm", "index.html"],
  },
};
const files = "/app/documents/repo/files";
const rootFile = { ...htmlFile, path: htmlFile.name };
const link = (name: string) =>
  screen.getByRole(name.startsWith("tab") ? "button" : "link", { name });
const href = (name: string) => link(name).getAttribute("href");

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(redirect).mockImplementation((url) => {
    throw new Error(`REDIRECT:${url}`);
  });
  mock.claims.mockResolvedValue({ isAdmin: false, claims: [] });
  client.params = new URLSearchParams();
});
afterEach(cleanup);

it("redirects to the first matching file in configuration order, escaping each segment", async () => {
  mock.list.mockResolvedValueOnce([
    htmlFile,
    { name: "first.html", path: "Filme/first.html", folder: true },
    { ...htmlFile, name: "start #1.htm", path: "Filme/A & B/start #1.htm" },
  ]);
  render(await Folder({ path: "Filme/A & B", repository }));
  expect(client.replace).toHaveBeenCalledWith(
    `${files}/Filme/A%20%26%20B/start%20%231.htm`,
  );
  expect(mock.list).toHaveBeenCalledTimes(1);
  expect(mock.claims).not.toHaveBeenCalled();
});

it.each([
  "first.html",
  "Filme/A & B/index.html",
  "Filme/other.html",
  "Filme/report #1.pdf",
])(
  "favorites %s directly regardless of the folder's preview configuration",
  async (path) => {
    const file = {
      ...htmlFile,
      name: path.split("/").at(-1)!,
      path,
      type: path.endsWith(".pdf") ? "application/pdf" : "text/html",
    };
    render(
      await File({
        file,
        repository: path.endsWith(".pdf")
          ? { ...repository, htmlPreview: undefined }
          : repository,
      }),
      { wrapper: SidebarProvider },
    );
    fireEvent.click(screen.getByRole("button", { name: "labelOptions" }));
    const favorite = await screen.findByRole("menuitem", {
      name: "tooltipAddFileFavorite",
    });
    expect(
      screen.queryByRole("menuitem", { name: /FolderFavorite/ }),
    ).toBeNull();
    fireEvent.click(favorite);
    expect(client.execute).toHaveBeenCalledWith({
      version: "favorites-v2",
      favorites: [
        { type: "documentRepository", id: "repo" },
        { type: "documentRepository", id: "repo", filePath: file.path },
      ],
      showInSidebar: false,
    });
    expect(mock.list).not.toHaveBeenCalled();
  },
);

it.each([
  [htmlFile, "tooltipAddFileFavorite", { filePath: htmlFile.path }],
  [
    { folder: true, name: "Reports", path: "Filme/Reports" },
    "tooltipAddFolderFavorite",
    { folderPath: "Filme/Reports" },
  ],
] as const)(
  "lets readers favorite a listed item via %s",
  async (item, action, target) => {
    mock.list.mockResolvedValueOnce([item]);
    render(await Folder({ path: "Filme", repository, filesOnly: true }), {
      wrapper: SidebarProvider,
    });
    fireEvent.click(screen.getByRole("button", { name: "labelActions" }));
    const favorite = await screen.findByRole("menuitem", { name: action });
    expect(screen.getAllByRole("menuitem", { name: /Favorite/ })).toHaveLength(
      1,
    );
    expect(screen.queryByRole("menuitem", { name: "labelTrash" })).toBeNull();
    fireEvent.click(favorite);
    expect(client.execute).toHaveBeenCalledWith({
      version: "favorites-v2",
      favorites: [
        { type: "documentRepository", id: "repo" },
        { type: "documentRepository", id: "repo", ...target },
      ],
      showInSidebar: false,
    });
  },
);

it("redirects a direct server request for the root despite a saved list preference", async () => {
  mock.list.mockResolvedValueOnce([rootFile]);
  const folder = await Folder({ path: "/", repository });
  vi.stubGlobal("window", undefined);
  try {
    expect(() => renderToString(folder)).toThrow(
      `REDIRECT:${files}/index.html`,
    );
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each(["preview=off", "view=table", "view=columns", "view=tiles-small"])(
  "does not replay the favorite redirect on the first return to the cached folder with %s",
  async (query) => {
    mock.list.mockResolvedValueOnce([rootFile]);
    const folder = await Folder({ path: "/", repository });
    const cachedFolder = (mode: "hidden" | "visible") => (
      <Activity mode={mode}>{cloneElement(folder)}</Activity>
    );
    const view = render(cachedFolder("visible"));
    expect(client.replace).toHaveBeenCalledExactlyOnceWith(
      `${files}/index.html`,
    );

    view.rerender(cachedFolder("hidden"));
    client.params = new URLSearchParams(query);
    view.rerender(cachedFolder("visible"));
    expect(client.replace).toHaveBeenCalledOnce();
    expect(redirect).not.toHaveBeenCalled();

    view.rerender(cachedFolder("hidden"));
    client.params = new URLSearchParams();
    view.rerender(cachedFolder("visible"));
    expect(client.replace).toHaveBeenCalledTimes(2);
  },
);

it.each([
  [true, "Index.html"],
  [false, "index.html"],
] as const)(
  "keeps the normal folder without a preview tab (enabled %s, %s)",
  async (autoOpen, name) => {
    mock.list.mockResolvedValueOnce([{ ...htmlFile, path: name, name }]);
    render(
      await Folder({
        path: "/",
        repository: {
          ...repository,
          htmlPreview: { autoOpen, startFiles: ["index.html"] },
        },
      }),
      { wrapper: SidebarProvider },
    );
    expect(screen.queryByRole("button", { name: "tabPreview" })).toBeNull();
    expect(screen.getByPlaceholderText("placeholderSearch")).toBeTruthy();
    expect(href("tabFiles")).toBe(`${files}?preview=off`);
  },
);

it("offers the file as the first repository tab when the list is explicitly requested", async () => {
  mock.list.mockResolvedValueOnce([htmlFile]);
  client.params = new URLSearchParams("preview=off");
  render(await Folder({ path: "Filme", repository, filesOnly: true }), {
    wrapper: SidebarProvider,
  });
  expect(screen.getAllByRole("button", { name: /^tab/ })[0]).toBe(
    link("tabPreview"),
  );
  expect(href("tabPreview")).toBe(`${files}/Filme/index.html`);
  expect(link("tabFiles").getAttribute("aria-current")).toBe("page");
  expect(href("tabFiles")).toBe(`${files}/Filme?preview=off`);
  expect(href("Filme")).toBe(`${files}/Filme?preview=off`);
  expect(href("labelRoot")).toBe(`${files}?preview=off`);
  expect(href("index.html")).toBe(`${files}/Filme/index.html`);
  expect(screen.queryByRole("tab")).toBeNull();
});

it("lets readers favorite the open folder from Options without replacing the root", async () => {
  mock.list.mockResolvedValueOnce([htmlFile]);
  render(await Folder({ path: "Filme/A & B", repository, filesOnly: true }), {
    wrapper: SidebarProvider,
  });
  fireEvent.click(screen.getByRole("button", { name: "labelOptions" }));
  const add = await screen.findByRole("menuitem", {
    name: "tooltipAddFolderFavorite",
  });
  expect(
    screen.queryByRole("menuitem", { name: "labelUploadFile" }),
  ).toBeNull();
  fireEvent.click(add);
  expect(client.execute).toHaveBeenCalledWith({
    version: "favorites-v2",
    favorites: [
      { type: "documentRepository", id: "repo" },
      { type: "documentRepository", id: "repo", folderPath: "Filme/A & B" },
    ],
    showInSidebar: false,
  });
});

it("keeps explicitly selected columns and sorting across repository and breadcrumb links", async () => {
  mock.list.mockResolvedValueOnce([htmlFile]).mockResolvedValueOnce([]);
  const query = "view=columns&sort=name%3Adesc";
  client.params = new URLSearchParams(query);
  render(await Folder({ path: "Filme", repository, view: "columns" }), {
    wrapper: SidebarProvider,
  });
  expect(screen.getByRole("region", { name: "labelColumns" })).toBeTruthy();
  expect(href("tabPreview")).toBe(`${files}/Filme/index.html?${query}`);
  expect(href("tabFiles")).toBe(`${files}/Filme?${query}&preview=off`);
  expect(href("Filme")).toBe(`${files}/Filme?${query}&preview=off`);
});

it("allows leaving the HTML file through a folder breadcrumb without a redirect loop", () => {
  client.params = new URLSearchParams("view=source");
  render(
    <StorageBreadcrumbs basePathApp={files} path={htmlFile.path} filesOnly />,
  );
  expect(href("labelRoot")).toBe(`${files}?preview=off`);
  expect(href("Filme")).toBe(`${files}/Filme?preview=off`);
  expect(href("index.html")).toBe(`${files}/Filme/index.html`);
});

it.each(["table", "tiles-small", "tiles-medium", "tiles-large"])(
  "keeps an explicit %s list through the start file",
  async (view) => {
    mock.list.mockResolvedValueOnce([htmlFile]);
    client.params = new URLSearchParams({ view });
    const result = render(await Folder({ path: "Filme", repository, view }), {
      wrapper: SidebarProvider,
    });
    expect(href("tabPreview")).toBe(`${files}/Filme/index.html?view=${view}`);
    result.rerender(
      <StorageBreadcrumbs basePathApp={files} path={htmlFile.path} filesOnly />,
    );
    expect(href("Filme")).toBe(`${files}/Filme?view=${view}&preview=off`);
  },
);

it.each(["info", "search"] as const)(
  "links %s to the root file and explicit list without leaking the search query",
  async (pathSegment) => {
    const supabase = await createSupabaseServerClient();
    mock.list.mockResolvedValueOnce([rootFile]);
    const preview = await getRepositoryRootHtmlPreview(repository, supabase);
    client.params = new URLSearchParams("query=private");
    render(
      <TabsDocumentRepository
        documentRepositoryId={repository.id}
        preview={preview}
        hasFulltextSearch
        pathSegment={pathSegment}
      />,
    );
    expect(mock.list).toHaveBeenCalledWith("/", expect.anything());
    expect(href("tabPreview")).toBe(`${files}/index.html`);
    expect(href("tabFiles")).toBe(`${files}?preview=off`);
  },
);

it("skips the optional root lookup when disabled and tolerates a failed lookup", async () => {
  const supabase = await createSupabaseServerClient();
  expect(
    await getRepositoryRootHtmlPreview(
      { ...repository, htmlPreview: undefined },
      supabase,
    ),
  ).toBeUndefined();
  expect(mock.list).not.toHaveBeenCalled();
  mock.list.mockRejectedValueOnce(new Error("Cannot list files"));
  expect(
    await getRepositoryRootHtmlPreview(repository, supabase),
  ).toBeUndefined();
});
