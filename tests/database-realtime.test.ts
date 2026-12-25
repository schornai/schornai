import { afterEach, expect, it, vi } from "vitest";
import { database } from "./helpers/supabase";
import {
  getDatabaseDocumentName,
  parseDatabaseDocumentName,
} from "../packages/database/src/database/_realtime";
import { getRealtimeDocumentPermission } from "../packages/database/src/realtime/getRealtimeDocumentPermission";
import { createDatabaseExtension } from "../packages/realtime/src/server/createDatabaseExtension";
import { createRealtimeAuthentication } from "../packages/realtime/src/server/createRealtimeAuthentication";
import {
  databaseChangesRoom,
  accessChanged,
} from "../packages/realtime/src/documents/database/_protocol";
import { notifyDatabaseChange } from "../packages/realtime/src/documents/database/notifyDatabaseChange";
import { getDatabaseNotificationVersion } from "../packages/database/src/database/getDatabaseNotificationVersion";
vi.mock(
  "@schornio/aibox-database/database/getDatabaseNotificationVersion",
  () => ({
    getDatabaseNotificationVersion: vi.fn(),
  }),
);

const databaseId = crypto.randomUUID();
const tableId = crypto.randomUUID();
const subscriptionId = crypto.randomUUID();
const name = getDatabaseDocumentName({ databaseId, subscriptionId });
const tableName = getDatabaseDocumentName({
  databaseId,
  tableId,
  subscriptionId,
});
const revision = (version: string) => "a".repeat(64) + "." + version.repeat(64);

afterEach(() => vi.useRealTimers());

it("authorizes the exact view through RLS, rejects shared/invalid rooms, and grants only read access", async () => {
  const { supabase, builders } = database({
    workspace_databases: { data: { id: databaseId } },
    database_tables: { data: { id: tableId } },
  });
  const permission = (documentName: string) =>
    getRealtimeDocumentPermission(documentName, {
      supabase,
      userId: crypto.randomUUID(),
    } as never);
  expect(parseDatabaseDocumentName(tableName)).toEqual({
    databaseId,
    tableId,
    subscriptionId,
  });
  for (const invalid of [
    "workspace_database___" + databaseId,
    name + "_suffix",
    name.replace(subscriptionId, "broken"),
    tableName.replace(tableId, "*"),
    name.replace(databaseId, "other"),
  ]) {
    expect(parseDatabaseDocumentName(invalid)).toBeUndefined();
    expect(await permission(invalid)).toBeUndefined();
  }
  expect(supabase.from).not.toHaveBeenCalled();
  expect(await permission(name)).toBe("read");
  expect(builders.workspace_databases!.eq).toHaveBeenCalledWith(
    "id",
    databaseId,
  );
  expect(await permission(tableName)).toBe("read");
  const table = builders.database_tables!;
  expect(table.eq.mock.calls).toEqual([
    ["database_id", databaseId],
    ["id", tableId],
  ]);
  table.maybeSingle
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: { id: tableId }, error: "denied" });
  expect(await permission(tableName)).toBeUndefined();
  expect(await permission(tableName)).toBeUndefined();
});

async function setup() {
  vi.useFakeTimers();
  const version = vi
    .mocked(getDatabaseNotificationVersion)
    .mockReset()
    .mockResolvedValue("initial");
  const current = vi
    .fn()
    .mockResolvedValue({ data: revision("1"), error: null });
  const deadline = vi.fn().mockResolvedValue({ data: null, error: null });
  const client = vi.fn(() => ({
    rpc: (method: string, args: unknown) =>
      method === "database_session_deadline" ? deadline() : current(args),
  }));
  const extension = createDatabaseExtension({
    supabaseServiceRole: {},
    createUserClient: client,
  } as never);
  const ack = vi.fn();
  const notify = (payload: string = accessChanged, worker = true) =>
    extension.onStateless!({
      documentName: databaseChangesRoom,
      payload,
      connection: {
        context: { authorization: { worker, expiresAt: Infinity } },
        sendStateless: ack,
      },
    } as never);
  const authorization = {
    token: "User verified",
    worker: false,
    expiresAt: Date.now() + 3_600_000,
  };
  const context = { authorization };
  const connection = {
    context,
    readOnly: true,
    sendStateless: vi.fn(),
    close: vi.fn(),
  };
  const subscribe = (payload = "subscribe", documentName = name) =>
    extension.onStateless!({ connection, documentName, payload } as never);
  return {
    authorization,
    ack,
    notify,
    client,
    connection,
    current,
    deadline,
    extension,
    subscribe,
    version,
    disconnect: () => extension.onDisconnect!({ context } as never),
    stop: () => extension.onDestroy!({} as never),
  };
}
const flush = () => vi.advanceTimersByTimeAsync(0);

it("uses the verified socket identity and never polls an idle subscription", async () => {
  const {
    authorization,
    ack,
    notify,
    client,
    connection,
    current,
    deadline,
    subscribe,
    stop,
    version,
  } = await setup();
  const auth = createRealtimeAuthentication({
    secret: "auth".repeat(10),
    authorizeUser: vi.fn(async () => ({
      permission: "read" as const,
      expiresAt: authorization.expiresAt,
    })),
  });
  await auth.connected!({
    context: { authorization },
    connection,
    documentName: name,
  } as never);
  await subscribe("subscribe-other");
  await subscribe("subscribe", "workspace_database___" + databaseId);
  connection.readOnly = false;
  await subscribe();
  connection.readOnly = true;
  authorization.worker = true;
  await subscribe();
  authorization.worker = false;
  expect(client).not.toHaveBeenCalled();
  await subscribe();
  await flush();
  expect(client).toHaveBeenCalledWith("verified");
  expect(current).toHaveBeenCalledWith({
    p_database_id: databaseId,
    p_table_id: undefined,
  });
  expect(connection.sendStateless).toHaveBeenLastCalledWith(revision("1"));
  await notify(databaseId, false);
  await notify("malformed");
  expect(ack).not.toHaveBeenCalled();
  await notify(crypto.randomUUID());
  expect(ack).toHaveBeenCalledExactlyOnceWith("ok");
  await vi.advanceTimersByTimeAsync(300000);
  expect(current).toHaveBeenCalledTimes(1);
  expect(deadline).toHaveBeenCalledTimes(1);
  expect(connection.close).not.toHaveBeenCalled();
  notify(databaseId);
  await flush();
  expect(current).toHaveBeenCalledTimes(2);
  expect(deadline).toHaveBeenCalledTimes(1);
  expect(connection.sendStateless).toHaveBeenCalledTimes(1);
  await subscribe();
  await flush();
  expect(connection.sendStateless).toHaveBeenCalledTimes(2);
  // A missed write or an out-of-band revocation is caught on room reauthorization.
  version.mockResolvedValue("changed");
  current.mockResolvedValueOnce({ data: null });
  await vi.advanceTimersByTimeAsync(60_000);
  expect(connection.sendStateless).toHaveBeenLastCalledWith("denied");
  expect(current).toHaveBeenCalledTimes(4);
  await auth.onDisconnect!({ context: { authorization } } as never);
  await stop();

  expect(vi.getTimerCount()).toBe(0);
});

it("coalesces overlapping notifications and discards a superseded projection after a role change", async () => {
  const { notify, connection, current, deadline, subscribe, stop } =
    await setup();
  const slow = Promise.withResolvers<{ data: string }>();
  current
    .mockReturnValueOnce(slow.promise)
    .mockResolvedValueOnce({ data: null });
  await subscribe();
  for (let i = 0; i < 8; i++) notify(databaseId);
  notify();
  expect(current).toHaveBeenCalledOnce();
  slow.resolve({ data: revision("2") });
  await flush();
  expect(current).toHaveBeenCalledTimes(2);
  expect(deadline).toHaveBeenCalledTimes(2);
  expect(connection.sendStateless.mock.calls).toEqual([["denied"]]);
  await stop();
});

it("discards a superseded denial and session deadline when access changes again", async () => {
  const { notify, connection, current, deadline, subscribe, stop } =
    await setup();
  const slow = Promise.withResolvers<{ data: null }>();
  const oldDeadline = Promise.withResolvers<{ data: number }>();
  current.mockReturnValueOnce(slow.promise);
  deadline.mockReturnValueOnce(oldDeadline.promise);
  await subscribe();
  notify();
  oldDeadline.resolve({ data: 0 });
  slow.resolve({ data: null });
  await flush();
  expect(connection.sendStateless.mock.calls).toEqual([[revision("1")]]);
  expect(connection.close).not.toHaveBeenCalled();
  await stop();
});

it("treats failed RPCs as temporary even if they return null or an authorization message", async () => {
  const { notify, connection, current, subscribe, stop } = await setup();
  current
    .mockResolvedValueOnce({ data: null, error: "private details" })
    .mockRejectedValueOnce(new Error("NOT_AUTHORIZED"));
  await subscribe();
  await flush();
  expect(connection.sendStateless.mock.calls).toEqual([["unavailable"]]);
  notify(databaseId);
  await flush();
  expect(connection.sendStateless).toHaveBeenCalledOnce();
  notify(databaseId);
  await flush();
  expect(connection.sendStateless).toHaveBeenLastCalledWith(revision("1"));
  expect(connection.close).not.toHaveBeenCalled();
  await stop();
});

it("reports confirmed access loss even when the other RPC fails", async () => {
  const { notify, connection, current, deadline, subscribe, stop } =
    await setup();
  current.mockResolvedValueOnce({ data: null, error: null });
  deadline.mockRejectedValueOnce(new Error("offline"));
  await subscribe();
  await flush();
  expect(connection.sendStateless.mock.calls).toEqual([["denied"]]);
  notify();
  await flush();
  expect(connection.sendStateless).toHaveBeenLastCalledWith(revision("1"));
  current.mockRejectedValueOnce(new Error("offline"));
  deadline.mockResolvedValueOnce({ data: 0 });
  notify();
  await flush();
  expect(connection.sendStateless).toHaveBeenLastCalledWith("denied");
  expect(connection.close).toHaveBeenCalledOnce();
  await stop();
});

it("rejects user tokens for the internal writer room even if a generic authorizer grants access", async () => {
  const authorizeUser = vi.fn(async () => ({
    permission: "read_write" as const,
    expiresAt: Date.now() + 1000,
  }));
  const auth = createRealtimeAuthentication({
    secret: "auth".repeat(10),
    authorizeUser,
  });
  await expect(
    auth.onAuthenticate!({
      connectionConfig: {},
      token: "User verified",
      documentName: databaseChangesRoom,
    } as never),
  ).rejects.toThrow("Unauthorized");
  expect(authorizeUser).not.toHaveBeenCalled();
});

it("never reports an already committed write as failed when the notifier is unavailable", async () => {
  vi.stubEnv("REALTIME_SERVER_SECRET", undefined);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    await expect(notifyDatabaseChange(databaseId)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      "DATABASE_NOTIFICATION_UNAVAILABLE",
    );
  } finally {
    warn.mockRestore();
    vi.unstubAllEnvs();
  }
});

it("falls back to the full user check when the recovery marker is unavailable", async () => {
  const { version, connection, subscribe, stop } = await setup();
  version.mockRejectedValueOnce(new Error("internal details"));
  await subscribe();
  await flush();
  expect(connection.sendStateless.mock.calls).toEqual([[revision("1")]]);
  await stop();
});

it("discards delayed responses after unsubscribe", async () => {
  const first = await setup();
  const version = Promise.withResolvers<string>();
  first.version.mockReturnValueOnce(version.promise);
  const subscribing = first.subscribe();
  await first.disconnect();
  version.resolve("changed");
  await subscribing;
  expect(first.current).not.toHaveBeenCalled();
  await first.stop();
  const second = await setup();
  const late = Promise.withResolvers<{ data: string }>();
  second.current.mockReturnValueOnce(late.promise);
  await second.subscribe();
  await second.disconnect();
  late.resolve({ data: revision("3") });
  second.notify(databaseId);
  await flush();
  expect(second.connection.sendStateless).not.toHaveBeenCalled();
  expect(second.current).toHaveBeenCalledOnce();
  await second.stop();
});

it("terminates at session expiry and discards a late projection", async () => {
  const { notify, connection, current, deadline, subscribe, stop } =
    await setup();
  deadline.mockResolvedValueOnce({ error: "private database error" });
  await subscribe();
  await flush();
  expect(connection.sendStateless.mock.calls).toEqual([["unavailable"]]);
  deadline.mockResolvedValueOnce({ data: Date.now() + 5000 });
  notify();
  await flush();
  expect(connection.sendStateless).toHaveBeenLastCalledWith(revision("1"));
  const late = Promise.withResolvers<{ data: string }>();
  current.mockReturnValueOnce(late.promise);
  notify(databaseId);
  await vi.advanceTimersByTimeAsync(5000);
  late.resolve({ data: revision("2") });
  await flush();
  expect(connection.close).toHaveBeenCalledWith({
    code: 4401,
    reason: "Unauthorized",
  });
  expect(connection.sendStateless).toHaveBeenLastCalledWith("denied");
  expect(current).toHaveBeenCalledTimes(3);
  await stop();
});

it("applies a newly shortened deadline even if the projection never completes", async () => {
  const { notify, connection, current, deadline, subscribe, stop } =
    await setup();
  await subscribe();
  await flush();
  current.mockReturnValueOnce(new Promise(() => {}));
  deadline.mockResolvedValueOnce({ data: Date.now() + 1000 });
  notify();
  await vi.advanceTimersByTimeAsync(1000);
  expect(connection.sendStateless.mock.calls).toEqual([
    [revision("1")],
    ["denied"],
  ]);
  expect(connection.close).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
  await stop();
});

it("keeps a token refresh distinct from a confirmed session expiry", async () => {
  const { authorization, connection, current, subscribe, stop } = await setup();
  authorization.expiresAt = Date.now() + 1000;
  const pending = Promise.withResolvers<{ data: string }>();
  current.mockReturnValueOnce(pending.promise);
  await subscribe();
  await vi.advanceTimersByTimeAsync(1000);
  pending.resolve({ data: revision("1") });
  await flush();
  expect(connection.sendStateless.mock.calls).toEqual([["unavailable"]]);
  expect(connection.close).toHaveBeenCalledOnce();
  await stop();
});

it("reports timeout as temporary and ignores late replies after closing", async () => {
  const stalled = await setup();
  const late = Promise.withResolvers<{ data: null }>();
  stalled.current.mockReturnValueOnce(late.promise);
  await stalled.subscribe();
  await vi.advanceTimersByTimeAsync(10000);
  late.resolve({ data: null });
  stalled.notify();
  await flush();
  expect(stalled.connection.close).toHaveBeenCalledWith({
    code: 1013,
    reason: "Unavailable",
  });
  expect(stalled.connection.sendStateless.mock.calls).toEqual([
    ["unavailable"],
  ]);
  await stalled.stop();
});
