import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { describe, expect, it, vi } from "vitest";
import { automationInputSchema } from "../../packages/database/src/automation/_schemas";
import { agentToStoragePath } from "../../packages/database/src/storage/_utils/agentToStoragePath";
import { databaseColumnSchema } from "../../packages/database/src/database/_schema";
import { validateCells } from "../../packages/database/src/database/_validation";
import {
  filmCounts,
  filmDashboard,
  filmExample,
} from "../../scripts/film-dashboard.mjs";

const sql = readFileSync(
  new URL("../../supabase/seed.sql", import.meta.url),
  "utf8",
);
const fixture = (tag: string) => JSON.parse(sql.split("$" + tag + "$")[1]!);

describe("film dashboard seed", () => {
  it("uses a single read-only table and a separate writable data directory", () => {
    const { databaseId, tableId } = fixture("row_trigger");
    const { agent, automation } = filmExample(
      databaseId,
      tableId,
      fixture("film").modelIdentifier,
    );
    expect(
      automationInputSchema.parse({
        ...automation,
        agentId: "agent",
        enabled: true,
      }).trigger,
    ).toEqual(fixture("row_trigger"));
    expect(agent.roles).toHaveLength(1);
    const [role] = agent.roles;
    expect(role.databaseMounts).toEqual([
      expect.objectContaining({ databaseId, tableId, permission: "read-only" }),
    ]);
    expect(role.toolChatAwareness.currentDateTime).toBe(true);
    expect(role.toolPlatformAccess).toBeUndefined();
    const resolve = (path: string) =>
      agentToStoragePath({
        agentId: "agent",
        activityId: "activity",
        mounts: role.documentRepositoryMounts,
        mountedDocumentRepositories: [
          {
            id: "repository",
            identifier: "demo-film-dashboard",
            workspaceId: agent.workspaceId,
            type: "database-v2",
            name: "Filmdashboard",
            description: "",
          },
        ],
        path,
      });
    expect(resolve("/data/statistics.json")).toMatchObject({
      path: "data/statistics.json",
      permission: "write",
      storage: {
        type: "documentRepository",
        documentRepositoryId: "repository",
      },
    });
    expect(resolve("/index.html")).toBeUndefined();
    expect(resolve("/data/../dashboard.js")).toBeUndefined();
  });

  it("uses valid demo cells and counts films once even with two genres", () => {
    const columns = databaseColumnSchema.array().parse(fixture("columns"));
    const extra = fixture("collection");
    const ids = Object.fromEntries(columns.map((c) => [c.name, c.id]));
    const rows = [
      { values: fixture("cells") },
      ...extra.map((item: Record<string, unknown>) => ({
        values: Object.fromEntries(
          Object.entries({
            Titel: item.title,
            Jahr: item.year,
            Genre: item.genres,
            Watchlist: item.watchlist,
            Regie: item.director,
          })
            .filter(([, value]) => value !== undefined)
            .map(([field, value]) => [ids[field], value]),
        ),
      })),
    ];
    for (const { values } of rows)
      expect(validateCells(columns, values)).toEqual(values);
    expect(filmCounts({ columns, rows })).toEqual({
      total: 7,
      watchlist: 5,
      years: { 1983: 1, 1997: 1, 2010: 1, 2024: 1, 2025: 2 },
      withGenre: 5,
      withDirector: 3,
      withCast: 1,
    });
  });
  it("rejects remote targets before opening a client", async () => {
    await expect(
      filmDashboard({ API_URL: "https://other.invalid:54321" }),
    ).rejects.toThrow("Abbruch");
  });
});

const asset = (file: string) =>
  readFileSync(
    new URL("../../supabase/film-dashboard/" + file, import.meta.url),
    "utf8",
  );

it("loads relative statistics, groups years, refreshes and retains good data on errors", async () => {
  const dom = new JSDOM(asset("index.html"), { runScripts: "outside-only" });
  const { window } = dom;
  const { document } = window;
  try {
    expect(document.querySelector("script")?.getAttribute("src")).toBe(
      "./dashboard.js",
    );
    expect(document.querySelector("link")?.getAttribute("href")).toBe(
      "./dashboard.css",
    );
    expect(document.querySelector("img")?.getAttribute("src")).toBe(
      "./film.svg",
    );
    const stats = {
      updatedAt: "2026-12-01T10:00:00Z",
      total: 3,
      watchlist: 2,
      years: { 2024: 1, 2025: 2 },
      withGenre: 3,
      withDirector: 2,
      withCast: 0,
    };
    const request = vi.fn().mockResolvedValueOnce(Response.json(stats));
    window.fetch = request;
    window.eval(asset("dashboard.js"));
    const text = (selector: string) =>
      document.querySelector(selector)?.textContent;
    await vi.waitFor(() => expect(text("#total")).toBe("3"));
    expect(request).toHaveBeenCalledWith("./data/statistics.json", {
      cache: "no-store",
    });
    expect(text("#years b")).toBe("3");
    document.getElementById("year")!.click();
    expect(
      Array.from(
        document.querySelectorAll("#years b"),
        (node) => node.textContent,
      ),
    ).toEqual(["1", "2"]);
    const refresh = document.getElementById("refresh")!;
    request.mockResolvedValueOnce(
      Response.json({ ...stats, updatedAt: "2026-12-01T10:35:12Z", total: 4 }),
    );
    refresh.click();
    await vi.waitFor(() => expect(text("#total")).toBe("4"));
    request.mockResolvedValueOnce(
      Response.json({
        ...stats,
        updatedAt: "2026-12-01T11:35:12Z",
        watchlist: 20,
      }),
    );
    refresh.click();
    await vi.waitFor(() =>
      expect(text("#status")).toContain("Letzter gültiger Stand"),
    );
    expect(text("#total")).toBe("4");
  } finally {
    window.close();
  }
});
