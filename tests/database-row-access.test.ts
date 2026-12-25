import { describe, expect, it } from "vitest";
import {
  accessForTable,
  createRowWriter,
  rowAccessSchema,
  usesRowOwner,
  validateRowAccess,
  type RowAccess,
} from "../packages/database/src/database/rowAccess";
import {
  createRowFilter,
  filterOperators,
  ownerColumn,
  rowFiltersSchema,
  type RowFilter,
} from "../packages/database/src/database/rowFilters";
import type {
  DatabaseColumn,
  DatabaseRow,
} from "../packages/database/src/database/_types";
import { getDatabaseRowAccess } from "../packages/database/src/database/getDatabaseRowAccess";

const userId = crypto.randomUUID();
const other = crypto.randomUUID();
const assigned: DatabaseColumn = {
  id: crypto.randomUUID(),
  type: "text",
  name: "Assigned",
};
const shared: DatabaseColumn = {
  id: crypto.randomUUID(),
  type: "checkbox",
  name: "Shared",
};
const columns = [assigned, shared];
const current = { columnId: assigned.id, operator: "isCurrentUser" } as const;
const own = { ...current, columnId: ownerColumn.id };
const rule = (...filters: RowFilter[]) => ({
  mode: "filter" as const,
  filters,
});
const row: DatabaseRow = {
  id: crypto.randomUUID(),
  owner: { name: "Ada", userId },
  values: { [assigned.id]: userId.toUpperCase() },
};
const access: RowAccess = {
  userRead: { mode: "none" },
  editorRead: rule(own, { ...current, join: "or" }),
  editorWrite: { mode: "own" },
};

describe("table row policies", () => {
  it("maps legacy flags and uses the caller's role in this workspace", () => {
    expect(accessForTable({})).toEqual({
      userRead: { mode: "all" },
      editorRead: { mode: "all" },
      editorWrite: { mode: "all" },
    });
    expect(
      accessForTable({ ownRowsOnly: true, editorsReadOnly: true }),
    ).toEqual({
      userRead: { mode: "own" },
      editorRead: { mode: "own" },
      editorWrite: { mode: "none" },
    });
    const table = {
      rowAccess: access,
      ownRowsOnly: true,
      editorsReadOnly: true,
    };
    expect(accessForTable(table)).toEqual(access);
    const read = (role: "editor" | "user" | "workspace-admin") =>
      getDatabaseRowAccess(
        "here",
        [
          { organization_id: "elsewhere", role: "workspace-admin" },
          { organization_id: "here", role },
        ],
        table,
      );
    expect(read("user")).toMatchObject({
      readRule: { mode: "none" },
      canViewAll: false,
      canEdit: false,
    });
    expect(read("editor")).toMatchObject({
      readRule: access.editorRead,
      canViewAll: false,
      canEdit: true,
    });
    expect(read("workspace-admin")).toMatchObject({
      readRule: { mode: "all" },
      canViewAll: true,
      canEdit: true,
    });
  });
  it("never treats a private predicate as an unrestricted legacy rule", () => {
    const table = {
      accessModes: {
        userRead: "none",
        editorRead: "filter",
        editorWrite: "own",
        showOwner: true,
      } as const,
    };
    const read = (role: "editor" | "user") =>
      getDatabaseRowAccess("here", [{ organization_id: "here", role }], table);
    expect(read("editor")).toMatchObject({
      readMode: "filter",
      readRule: undefined,
      canViewAll: false,
      canEdit: true,
    });
    expect(read("user")).toMatchObject({
      readMode: "none",
      readRule: { mode: "none" },
      canViewAll: false,
      canEdit: false,
    });
  });
  it("requires a complete policy and a nonempty, balanced expression", () => {
    expect(rowAccessSchema.parse(access)).toEqual(access);
    for (const editorRead of [
      undefined,
      rule(),
      rule({ ...own, open: 1 }),
      rule({ ...current, value: userId }),
      { mode: "all", filters: [] },
      { mode: "unknown" },
    ])
      expect(rowAccessSchema.safeParse({ ...access, editorRead }).success).toBe(
        false,
      );
    for (const filter of [own, current]) {
      expect(rowFiltersSchema.safeParse([filter]).success).toBe(false);
      expect(() => createRowFilter(columns, [filter])).toThrow(
        "DATABASE_INVALID_FILTER",
      );
    }
    expect(filterOperators("text")).not.toContain("isCurrentUser");
    expect(filterOperators("text", true)).toContain("isCurrentUser");
    expect(filterOperators("email", true)).not.toContain("isCurrentUser");
  });
  it("rejects stale columns or invalid operators in any policy branch", () => {
    validateRowAccess(columns, access);
    for (const invalid of [
      { ...current, columnId: other },
      { ...current, columnId: shared.id },
      { ...own, operator: "isNotEmpty" as const },
    ])
      expect(() =>
        validateRowAccess(columns, {
          ...access,
          editorWrite: rule(own, { ...invalid, join: "or" }),
        }),
      ).toThrow("DATABASE_INVALID_ROW_ACCESS");
    expect(() =>
      validateRowAccess([{ ...assigned, type: "email" }], access),
    ).toThrow("DATABASE_INVALID_ROW_ACCESS");
    expect(
      usesRowOwner({ rowAccess: { ...access, editorWrite: { mode: "all" } } }),
    ).toBe(true);
    expect(
      usesRowOwner({ rowAccess: { ...access, editorRead: rule(current) } }),
    ).toBe(true);
    expect(
      usesRowOwner({
        rowAccess: {
          ...access,
          editorRead: rule(current),
          editorWrite: { mode: "all" },
        },
      }),
    ).toBe(false);
  });
  it("intersects editor reads and writes and never treats an absent owner or account ID as another person", () => {
    const writable = (
      editorRead: RowAccess["editorRead"],
      editorWrite: RowAccess["editorWrite"],
    ) =>
      createRowWriter(
        { columns, rowAccess: { ...access, editorRead, editorWrite } },
        userId,
      );
    const allowed = writable(rule(current), { mode: "own" });
    expect(allowed(row)).toBe(true);
    expect(allowed({ ...row, owner: undefined })).toBe(false);
    expect(allowed({ ...row, values: { [assigned.id]: other } })).toBe(false);
    expect(writable({ mode: "all" }, { mode: "none" })(row)).toBe(false);
    expect(writable({ mode: "none" }, { mode: "all" })(row)).toBe(false);
    const foreign = writable(
      rule({ ...own, operator: "isNotCurrentUser" }),
      rule({ ...current, operator: "isNotCurrentUser" }),
    );
    const someoneElse = {
      ...row,
      owner: { name: "Else", userId: other },
      values: { [assigned.id]: other },
    };
    expect(foreign(someoneElse)).toBe(true);
    expect(foreign({ ...someoneElse, owner: undefined })).toBe(false);
    for (const value of [null, "", userId])
      expect(
        foreign({ ...someoneElse, values: { [assigned.id]: value } }),
      ).toBe(false);
  });
});
