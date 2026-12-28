// @vitest-environment jsdom
import { client } from "./client-setup";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DocumentRepository } from "@schornio/aibox-package-database/documentRepositories/_types";
import { SidebarProvider } from "../../packages/ui/src/components/sidebar";
import { SidebarFavoriteItemDocumentRepository } from "../../apps/web/app/(main)/_components/SidebarFavoriteItem";
import { DocumentRepositoryCard } from "../../apps/web/app/(main)/app/documents/_components/DocumentRepositoryCard";

vi.mock("../../apps/web/app/(main)/_actions/updateFavorite", () => ({
  updateFavorite: vi.fn(),
}));

const documentRepository: DocumentRepository = {
  id: "repo",
  identifier: "repo",
  workspaceId: "workspace",
  name: "Team",
  description: "Shared documents",
  type: "database-v2",
  htmlPreview: { autoOpen: true, startFiles: ["index.html"] },
};
const root = { id: documentRepository.id, type: "documentRepository" } as const;
const folderPath = "Project #1/Plans & notes";
const folder = { ...root, folderPath };
const sibling = { ...root, folderPath: "Project #2/Plans & notes" };
const file = { ...root, filePath: `${folderPath}/Draft #2.pdf` };
const html = {
  ...root,
  filePath: `${folderPath}/index.html`,
  fileTitle: "Project overview & status",
};
const favorites = {
  version: "favorites-v2" as const,
  showInSidebar: true,
  favorites: [root, folder, sibling, file, html],
};
const folderHref =
  "/app/documents/repo/files/Project%20%231/Plans%20%26%20notes";
const targets = [
  {
    kind: "Folder",
    target: folder,
    name: "Plans & notes",
    parent: "Team / Project #1",
    href: folderHref,
    tooltip: "Team / Project #1 / Plans & notes",
    remaining: [root, sibling, file, html],
  },
  {
    kind: "File",
    target: file,
    name: "Draft #2.pdf",
    parent: "Team / Project #1 / Plans & notes",
    href: `${folderHref}/Draft%20%232.pdf`,
    tooltip: "Team / Project #1 / Plans & notes / Draft #2.pdf",
    remaining: [root, folder, sibling, html],
  },
  {
    kind: "File",
    target: html,
    name: html.fileTitle,
    parent: "Team / Project #1 / Plans & notes",
    href: `${folderHref}/index.html`,
    tooltip:
      "Project overview & status (Team / Project #1 / Plans & notes / index.html)",
    remaining: [root, folder, sibling, file],
  },
];

beforeEach(() => {
  client.execute.mockClear();
  client.push.mockClear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it.each(targets)(
  "links the sidebar item and its menu to $name without overriding automatic preview",
  async ({ target, name, parent, href, kind, tooltip }) => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }));
    render(
      <SidebarProvider>
        <SidebarFavoriteItemDocumentRepository
          documentRepository={documentRepository}
          favorites={favorites}
          target={target}
        />
      </SidebarProvider>,
    );
    const link = screen.getByRole("link");
    expect(link.textContent).toContain(name);
    expect(link.textContent).toContain(parent);
    expect(link.contains(screen.getByTitle(tooltip))).toBe(true);
    expect(link.getAttribute("href")).toBe(href);
    fireEvent.click(screen.getByRole("button", { name: "labelActions" }));
    fireEvent.click(
      await screen.findByRole("menuitem", { name: `tooltip${kind}` }),
    );
    expect(client.push).toHaveBeenCalledWith(href);
  },
);

it.each(targets)(
  "opens $name from either dashboard action and removes only that favorite",
  ({ target, name, parent, href, kind, tooltip, remaining }) => {
    render(
      <DocumentRepositoryCard
        documentRepository={documentRepository}
        favorites={favorites}
        target={target}
      />,
    );
    expect(screen.getByText(parent)).toBeTruthy();
    expect(screen.getByText(`label${kind}`)).toBeTruthy();
    const heading = screen.getByRole("heading", { name });
    expect(heading.closest("button")?.title).toBe(tooltip);
    fireEvent.click(heading);
    fireEvent.click(screen.getByRole("button", { name: `tooltip${kind}` }));
    expect(client.push.mock.calls).toEqual([[href], [href]]);
    fireEvent.click(
      screen.getByRole("button", { name: `tooltipRemove${kind}Favorite` }),
    );
    expect(client.execute).toHaveBeenCalledWith({
      ...favorites,
      favorites: remaining,
    });
  },
);

it("uses the HTML filename when no page title is available", () => {
  render(
    <DocumentRepositoryCard
      documentRepository={documentRepository}
      target={{ filePath: html.filePath }}
    />,
  );
  fireEvent.click(screen.getByRole("heading", { name: "index.html" }));
  expect(client.push).toHaveBeenCalledWith(`${folderHref}/index.html`);
});

it("keeps repository favorites on the default route with automatic preview", () => {
  render(
    <DocumentRepositoryCard
      documentRepository={documentRepository}
      favorites={favorites}
    />,
  );
  fireEvent.click(screen.getByRole("heading", { name: "Team" }));
  expect(client.push).toHaveBeenCalledWith("/app/documents/repo/files");
});
