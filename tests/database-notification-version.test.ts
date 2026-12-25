import { afterEach, expect, it, vi } from "vitest";
import { database, type Response } from "./helpers/supabase";
import type { SupabaseClient } from "../packages/database/src/_shared/_types";
import { getDatabaseNotificationVersion } from "../packages/database/src/database/getDatabaseNotificationVersion";

const databaseId = crypto.randomUUID();
const globalMarker = { database_id: null, generation: crypto.randomUUID() };
const localMarker = {
  database_id: databaseId,
  generation: crypto.randomUUID(),
};
const unavailable = "DATABASE_NOTIFICATION_UNAVAILABLE";

function setup(response: Response) {
  const { supabase, builders } = database({ database_notifications: response });
  return {
    query: builders.database_notifications!,
    from: supabase.from,
    read: (id: string = databaseId) =>
      getDatabaseNotificationVersion(id, {
        supabaseServiceRole: supabase as unknown as SupabaseClient,
      }),
  };
}

afterEach(() => vi.restoreAllMocks());

it("reads only global and authorized database markers with a two-second deadline", async () => {
  const signal = new AbortController().signal;
  const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValueOnce(signal);
  const { from, query, read } = setup({ data: [localMarker, globalMarker] });
  await expect(read(databaseId.toUpperCase())).resolves.toBe(
    `${globalMarker.generation}.${localMarker.generation}`,
  );
  expect(from).toHaveBeenCalledExactlyOnceWith("database_notifications");
  expect(query.select).toHaveBeenCalledExactlyOnceWith(
    "database_id,generation",
  );
  expect(query.or).toHaveBeenCalledExactlyOnceWith(
    `database_id.is.null,database_id.eq.${databaseId}`,
  );
  expect(timeout).toHaveBeenCalledWith(2_000);
  expect(query.abortSignal).toHaveBeenCalledWith(signal);
});

it("preserves scope and order when markers are missing, reordered or replaced", async () => {
  const version = (...data: unknown[]) => setup({ data }).read();
  await expect(version()).resolves.toBe(".");
  await expect(version(localMarker)).resolves.toBe(
    `.${localMarker.generation}`,
  );
  await expect(version(globalMarker)).resolves.toBe(
    `${globalMarker.generation}.`,
  );
  const both = await version(globalMarker, localMarker);
  await expect(version(localMarker, globalMarker)).resolves.toBe(both);
  await expect(
    version({ ...globalMarker, generation: crypto.randomUUID() }, localMarker),
  ).resolves.not.toBe(both);
  await expect(
    version(globalMarker, { ...localMarker, generation: crypto.randomUUID() }),
  ).resolves.not.toBe(both);
});

it("rejects malformed identifiers before building a service-role filter", async () => {
  const { read, from } = setup({ data: [] });
  await expect(read(databaseId + ",other")).rejects.toThrow(unavailable);
  expect(from).not.toHaveBeenCalled();
});

it.each([
  { data: [localMarker], error: { message: "private details" } },
  { data: null },
  { data: [{ database_id: null, generation: "invalid" }] },
  { data: [{ ...localMarker, database_id: crypto.randomUUID() }] },
  { data: [globalMarker, globalMarker] },
])(
  "rejects failed or invalid marker reads without exposing details",
  async (response) => {
    await expect(setup(response).read()).rejects.toEqual(
      new Error(unavailable),
    );
  },
);

it("sanitizes transport exceptions", async () => {
  const { read, query } = setup({ data: [] });
  query.abortSignal.mockRejectedValueOnce(
    new Error("private connection details"),
  );
  await expect(read()).rejects.toEqual(new Error(unavailable));
});
