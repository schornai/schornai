// @vitest-environment jsdom
import { client } from "./client-setup";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import {
  act,
  render,
  screen,
  fireEvent,
  cleanup,
  within,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SidebarProvider } from "@schornio/aibox-package-ui/components/sidebar";
import {
  database,
  workspace,
  favorites,
} from "../../apps/web/stories/(main)/app/databases/fixtures";
import Loading from "../../apps/web/app/(main)/app/databases/loading";
import { DatabaseList } from "../../apps/web/app/(main)/app/databases/_components/DatabaseList";
import { DatabaseInfo } from "../../apps/web/app/(main)/app/databases/_components/DatabaseInfo";
import { DatabaseEditor } from "../../apps/web/app/(main)/app/databases/_components/DatabaseEditor";
import { saveDatabase } from "../../apps/web/app/(main)/app/databases/_actions/saveDatabase";
import { deleteDatabase } from "../../apps/web/app/(main)/app/databases/_actions/deleteDatabase";
vi.mock(
  "../../apps/web/app/(main)/app/databases/_actions/saveDatabase",
  () => ({ saveDatabase: vi.fn() }),
);
vi.mock(
  "../../apps/web/app/(main)/app/databases/_actions/deleteDatabase",
  () => ({ deleteDatabase: vi.fn() }),
);
vi.mock("../../apps/web/app/(main)/_actions/updateFavorite", () => ({
  updateFavorite: vi.fn(),
}));
vi.mock("../../apps/web/app/(main)/app/xrag/_actions/exportXRAG", () => ({
  exportXRAG: vi.fn(),
}));
vi.mock(
  "../../apps/web/app/(main)/app/xrag/_actions/getXRAGPackageOptions",
  () => ({
    getXRAGPackageOptions: vi.fn(),
  }),
);
vi.mock(
  "../../apps/web/app/(main)/app/xrag/_actions/addXRAGPackageItem",
  () => ({
    addXRAGPackageItem: vi.fn(),
  }),
);
vi.mock(
  "../../apps/web/app/(main)/app/xrag/_actions/getResourceIdentity",
  () => ({
    getResourceIdentity: vi.fn(),
  }),
);
vi.mock(
  "../../apps/web/app/(main)/app/xrag/_actions/setResourceIdentity",
  () => ({
    setResourceIdentity: vi.fn(),
  }),
);

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
  client.params = new URLSearchParams();
  client.execute.mockReset();
  client.push.mockClear();
  client.actionErrored = false;
  client.pending = false;
});
afterEach(cleanup);
const props = {
  workspaces: [workspace],
  theme: { version: "theme-v2" as const },
};
const other = { ...database, id: "other", name: "Archiv" };
const list = {
  databases: [database, other],
  favorites,
  workspaces: [workspace],
};
it("marks the database view as busy while the authorized contents load", () => {
  const ui = render(
    <SidebarProvider>
      <Loading />
    </SidebarProvider>,
  );
  expect(ui.container.querySelector('[aria-busy="true"]')).toBeTruthy();
  expect(screen.queryByText(database.name)).toBeNull();
});

it("opens a record from a card, filters the list, and exposes management only to admins", async () => {
  const ui = render(
    <SidebarProvider>
      <DatabaseList {...list} />
    </SidebarProvider>,
  );
  expect(
    screen.getByText(database.name).closest("a")?.getAttribute("href"),
  ).toBe(`/app/databases/${database.id}`);
  expect(ui.container.querySelectorAll('a[href$="/edit"]')).toHaveLength(2);
  expect(ui.container.querySelectorAll('a[href$="/info"]')).toHaveLength(2);
  fireEvent.change(screen.getByPlaceholderText("labelSearch"), {
    target: { value: "zzzzzzzz" },
  });
  await waitFor(() => expect(screen.getByText("labelNoResults")).toBeTruthy());
  ui.unmount();
  render(
    <SidebarProvider>
      <DatabaseList
        {...list}
        workspaces={[{ ...workspace, claim: "editor" }]}
      />
    </SidebarProvider>,
  );
  expect(screen.queryByText("labelNew")).toBeNull();
  expect(document.querySelector('a[href$="/edit"]')).toBeNull();
});
it.each(["favorite", "first-letter", "workspace", "no-group"])(
  "groups table rows by %s with view preferences",
  (group) => {
    const ui = render(
      <SidebarProvider>
        <DatabaseList
          {...list}
          preferences={{ view: "table", group, sort: "name:asc" }}
        />
      </SidebarProvider>,
    );
    const table = within(screen.getByRole("table"));
    expect(table.getByText("Archiv")).toBeTruthy();
    expect(table.getByText(database.name)).toBeTruthy();
    if (group === "favorite")
      expect(table.getByText("labelOther")).toBeTruthy();
    if (group === "first-letter") expect(table.getByText("F")).toBeTruthy();
    if (group === "workspace")
      expect(table.getAllByText(workspace.name).length).toBeGreaterThan(2);
    expect(ui.container.querySelectorAll('a[href$="/edit"]')).toHaveLength(2);
  },
);
it("offers the same resource actions from the info view", () => {
  render(
    <DatabaseInfo
      database={database}
      workspace={workspace}
      favorites={favorites}
    />,
  );
  expect(screen.getByText("labelOpen").closest("a")?.getAttribute("href")).toBe(
    `/app/databases/${database.id}`,
  );
  fireEvent.click(screen.getByText("labelRemoveFavorite"));
  expect(client.execute).toHaveBeenCalledWith({ ...favorites, favorites: [] });
  fireEvent.click(screen.getByText("labelExport"));
  expect(client.execute).toHaveBeenLastCalledWith({
    kind: "database",
    id: database.id,
  });
  expect(screen.getByText("labelAdd")).toBeTruthy();
});
it("keeps database export and package actions out of previews and non-admin views", () => {
  const view = render(
    <DatabaseInfo database={database} workspace={workspace} preview />,
  );
  expect(screen.queryByText("labelExport")).toBeNull();
  expect(screen.queryByText("labelAdd")).toBeNull();
  view.rerender(
    <DatabaseInfo
      database={database}
      workspace={{ ...workspace, claim: "editor" }}
    />,
  );
  expect(screen.getByText("labelOpen")).toBeTruthy();
  expect(screen.queryByText("labelExport")).toBeNull();
  expect(screen.queryByText("labelAdd")).toBeNull();
});
it("loads an existing database's XRAG identity from its settings", () => {
  client.params.set("view", "settings");
  render(
    <SidebarProvider>
      <DatabaseEditor {...props} initial={database} />
    </SidebarProvider>,
  );
  expect(screen.getByLabelText("labelGlobalId")).toBeTruthy();
  expect(client.execute).toHaveBeenCalledWith({
    kind: "database",
    id: database.id,
  });
});
it("keeps an invalid or failed create draft, then navigates on success", async () => {
  client.params.set("view", "settings");
  const view = (
    <SidebarProvider>
      <DatabaseEditor {...props} />
    </SidebarProvider>
  );
  const ui = render(view);
  expect(screen.queryByText("labelGlobalId")).toBeNull();
  fireEvent.click(screen.getByText("labelCreate"));
  expect(screen.getByText("errorName")).toBeTruthy();
  expect(client.execute).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("labelName"), {
    target: { value: "Neu" },
  });
  fireEvent.change(screen.getByLabelText("labelDescription"), {
    target: { value: "Beschreibung" },
  });
  expect(screen.queryByTitle("film")).toBeNull();
  expect(screen.getByText("buttonMoreIcons")).toBeTruthy();
  fireEvent.click(screen.getByTitle("layers"));
  fireEvent.click(screen.getByText("labelCreate"));
  expect(client.execute).toHaveBeenCalledWith(
    expect.objectContaining({
      name: "Neu",
      description: "Beschreibung",
      workspaceId: workspace.id,
      icon: { type: "icon-lucide", iconName: "layers" },
    }),
  );
  client.actionErrored = true;
  ui.rerender(
    <SidebarProvider>
      <DatabaseEditor {...props} />
    </SidebarProvider>,
  );
  expect(screen.getByText("errorSave")).toBeTruthy();
  expect(screen.getByDisplayValue("Neu")).toBeTruthy();
  expect(client.push).not.toHaveBeenCalledWith(`/app/databases/${database.id}`);
  act(() =>
    client.actionOptionsByAction
      .get(saveDatabase)
      .onSuccess({ data: { id: database.id } }),
  );
  expect(client.push).toHaveBeenCalledWith(`/app/databases/${database.id}`);
});
it("requires confirmation to delete and leaves only on success", async () => {
  const user = userEvent.setup();
  render(
    <SidebarProvider>
      <DatabaseEditor {...props} initial={database} />
    </SidebarProvider>,
  );
  await user.click(screen.getByText("labelDelete"));
  const dialog = await screen.findByRole("alertdialog");
  await user.click(within(dialog).getByRole("button", { name: "labelDelete" }));
  expect(client.execute).toHaveBeenCalledWith({ databaseId: database.id });
  expect(client.push).not.toHaveBeenCalled();
  act(() => client.actionOptionsByAction.get(deleteDatabase).onSuccess());
  expect(client.push).toHaveBeenCalledWith("/app/databases");
});
