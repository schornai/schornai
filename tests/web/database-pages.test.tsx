import "./client-setup";
import { beforeEach, expect, it, vi } from "vitest";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  database,
  workspace,
  favorites,
} from "../../apps/web/stories/(main)/app/databases/fixtures";
import List from "../../apps/web/app/(main)/app/databases/page";
import New from "../../apps/web/app/(main)/app/databases/new/page";
import Info from "../../apps/web/app/(main)/app/databases/[databaseId]/info/page";
import Edit from "../../apps/web/app/(main)/app/databases/[databaseId]/edit/page";
import { getDatabaseContext } from "../../apps/web/app/_models/getDatabaseContext";
import { saveDatabase } from "../../apps/web/app/(main)/app/databases/_actions/saveDatabase";
import { deleteDatabase } from "../../apps/web/app/(main)/app/databases/_actions/deleteDatabase";

vi.mock("../../apps/web/app/(main)/_actions/updateFavorite", () => ({
  updateFavorite: vi.fn(),
}));
const io = vi.hoisted(() => ({
  databases: vi.fn(),
  workspaces: vi.fn(),
  auth: vi.fn(),
  notify: vi.fn(),
  service: vi.fn(),
  save: vi.fn(),
  remove: vi.fn(),
}));
vi.mock(
  "@schornio/aibox-realtime/documents/database/notifyDatabaseChange",
  () => ({
    notifyDatabaseChange: io.notify,
  }),
);
vi.mock("@schornio/aibox-package-database/database/getDatabases", () => ({
  getDatabases: io.databases,
}));
vi.mock("@schornio/aibox-package-database/database/saveDatabase", () => ({
  saveDatabase: io.save,
}));
vi.mock("@schornio/aibox-package-database/database/deleteDatabase", () => ({
  deleteDatabase: io.remove,
}));
vi.mock("@/lib/supabase/createSupabaseServerClient", () => ({
  createSupabaseServerClient: async () => ({ scoped: true }),
}));
vi.mock("@/lib/supabase/createSupabaseServiceRoleClient", () => ({
  createSupabaseServiceRoleClient: io.service,
}));
vi.mock("@/lib/platformMcp/getAuthorizationUser", () => ({
  getAuthorizationUser: io.auth,
}));
vi.mock("../../apps/web/app/_models/getWorkspaceClaims", () => ({
  getWorkspaceClaims: io.workspaces,
}));
vi.mock("../../apps/web/app/_models/currentUserConfigFavorites", () => ({
  getCurrentUserConfigFavorites: async () => ({
    ...favorites,
    agents: [{ id: "unrelated" }],
  }),
}));
vi.mock("@/lib/groupSortView/model", () => ({
  getGroupSortViewPreferences: async () => ({ view: "table" }),
}));
vi.mock("../../apps/web/app/_models/systemConfigTheme", () => ({
  getSystemConfigTheme: async () => ({ version: "theme-v2" }),
}));

const target = { databaseId: database.id };
const params = Promise.resolve(target);
const user = { id: "account" };
const claims = [{ organization_id: workspace.id, role: "workspace-admin" }];
beforeEach(() => {
  vi.clearAllMocks();
  io.databases.mockResolvedValue([database]);
  io.workspaces.mockResolvedValue({
    claims: [workspace, { ...workspace, id: "other", claim: "user" }],
  });
  io.auth.mockResolvedValue({ user, claims });
  io.service.mockReturnValue({ service: true });
  io.save.mockResolvedValue({ id: database.id });
  vi.mocked(notFound).mockImplementation(() => {
    throw Error("NOT_FOUND");
  });
});
it("loads list, creation, info and editing without forwarding other favorite data", async () => {
  const list = await List();
  expect(list.props).toMatchObject({
    databases: [database],
    preferences: { view: "table" },
  });
  expect(list.props.favorites).toEqual(favorites);
  expect((await New()).props.workspaces).toEqual([workspace]);
  expect((await Edit({ params })).props.initial).toEqual(database);
  expect(await Info({ params })).toBeTruthy();
  expect(io.databases).toHaveBeenLastCalledWith(
    { supabase: { scoped: true } },
    [database.id],
  );
});
it("hides administrative routes for readers and hides invisible resources for everyone", async () => {
  io.workspaces.mockResolvedValue({
    claims: [{ ...workspace, claim: "user" }],
  });
  expect(await Info({ params })).toBeTruthy();
  await expect(New()).rejects.toThrow("NOT_FOUND");
  await expect(Edit({ params })).rejects.toThrow("NOT_FOUND");
  io.databases.mockResolvedValue([]);
  await expect(Info({ params })).rejects.toThrow("NOT_FOUND");
  await expect(
    Info({ params: Promise.resolve({ databaseId: "bad" }) }),
  ).rejects.toThrow("NOT_FOUND");
});
it("authorizes the persisted owner before using privileged operations", async () => {
  io.auth.mockResolvedValue({
    user,
    claims: [
      { organization_id: workspace.id, role: "user" },
      { organization_id: "other", role: "workspace-admin" },
    ],
  });
  await expect(getDatabaseContext(target, "editor")).rejects.toThrow(
    "NOT_AUTHORIZED",
  );
  expect(
    (await saveDatabase({ ...database, workspaceId: "other" }))?.serverError,
  ).toBe("INTERNAL_SERVER_ERROR");
  expect((await deleteDatabase(target))?.serverError).toBe(
    "INTERNAL_SERVER_ERROR",
  );
  io.databases.mockResolvedValue([]);
  await expect(getDatabaseContext(target, "user")).rejects.toThrow(
    "NOT_AUTHORIZED",
  );
  expect(io.service).not.toHaveBeenCalled();
  expect(io.save).not.toHaveBeenCalled();
  expect(io.remove).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});
it("validates settings, returns only the id and invalidates favorites after successful changes", async () => {
  expect(
    (await saveDatabase({ ...database, name: "  " }))?.validationErrors,
  ).toBeTruthy();
  expect(io.save).not.toHaveBeenCalled();
  expect((await saveDatabase({ ...database, id: undefined }))?.data).toEqual({
    id: database.id,
  });
  expect(io.databases).not.toHaveBeenCalled();
  await saveDatabase(database);
  expect(io.save).toHaveBeenCalledWith(database, {
    supabase: { scoped: true },
    supabaseServiceRole: { service: true },
    notifyDatabaseChange: io.notify,
    claims,
    userId: user.id,
  });
  await deleteDatabase(target);
  expect(io.remove).toHaveBeenCalledWith(
    target,
    expect.objectContaining({
      userId: user.id,
      notifyDatabaseChange: io.notify,
    }),
  );
  expect(revalidatePath).toHaveBeenCalledTimes(3);
  expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
});
