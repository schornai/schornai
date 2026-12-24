import { afterEach, describe, expect, it, vi } from "vitest";
import { database } from "./helpers/supabase";
import {
  getDatabaseDocumentName,
  parseDatabaseDocumentName,
} from "../packages/database/src/database/_realtime";
import { getRealtimeDocumentPermission } from "../packages/database/src/realtime/getRealtimeDocumentPermission";
import { createDatabaseExtension } from "../packages/realtime/src/server/createDatabaseExtension";
import { createRealtimeAuthentication } from "../packages/realtime/src/server/createRealtimeAuthentication";
import { watchDatabases } from "../packages/database/src/database/watchDatabases";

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

function feed() {
  const channels: ReturnType<typeof channel>[] = [];
  function channel() {
    const listeners = new Map<string, (event: unknown) => void>();
    const instance = {
      on: vi.fn(
        (type: string, _filter: unknown, listen: (event: unknown) => void) => {
          listeners.set(type, listen);
          return instance;
        },
      ),
      subscribe: vi.fn((notify: (value: string) => void) => {
        listeners.set("state", notify);
        return instance;
      }),
      status: (value: string) => listeners.get("state")!(value),
      event: (id: string | null) =>
        listeners.get("postgres_changes")!({
          eventType: "UPDATE",
          new: { database_id: id },
        }),
      error: () => listeners.get("system")!({ status: "error" }),
    };
    return instance;
  }
  const service = {
    channel: vi.fn(() => {
      const next = channel();
      channels.push(next);
      return next;
    }),
    removeChannel: vi.fn().mockResolvedValue("ok"),
  };
  return {
    channels,
    service,
    options: { supabaseServiceRole: service } as never,
  };
}

describe("database notification transport", () => {
  it("listens to the internal pulse only, suspends on feed loss and reconciles every rejoin", async () => {
    vi.useFakeTimers();
    const { channels, service, options } = feed();
    const changed = vi.fn();
    const stop = watchDatabases(options, changed);
    const first = channels[0]!;
    expect(service.channel).toHaveBeenCalledWith("database-notifications", {
      config: { postgres_changes_options: { wait: true } },
    });
    expect(first.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "*", schema: "public", table: "database_notifications" },
      expect.any(Function),
    );
    first.status("SUBSCRIBED");
    first.event(databaseId);
    first.event(null);
    first.status("CHANNEL_ERROR");
    first.event(databaseId);
    first.status("CLOSED");
    expect(changed.mock.calls).toEqual([[], [databaseId], [undefined], [null]]);
    await vi.advanceTimersByTimeAsync(1000);
    const second = channels[1]!;
    second.status("SUBSCRIBED");
    expect(changed).toHaveBeenLastCalledWith();
    second.error();
    expect(changed).toHaveBeenLastCalledWith(null);
    await stop();
    await vi.advanceTimersByTimeAsync(30000);
    expect(service.channel).toHaveBeenCalledTimes(2);
    expect(service.removeChannel).toHaveBeenCalledTimes(2);
  });
});

async function setup() {
  vi.useFakeTimers();
  const { channels, service } = feed();
  const current = vi
    .fn()
    .mockResolvedValue({ data: revision("1"), error: null });
  const deadline = vi.fn().mockResolvedValue({ data: null, error: null });
  const client = vi.fn(() => ({
    rpc: (method: string, args: unknown) =>
      method === "database_session_deadline" ? deadline() : current(args),
  }));
  const extension = createDatabaseExtension({
    supabaseServiceRole: service,
    createUserClient: client,
  } as never);
  await extension.onListen!({} as never);
  const channel = channels[0]!;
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
    channel,
    client,
    connection,
    current,
    deadline,
    extension,
    subscribe,
    service,
    disconnect: () => extension.onDisconnect!({ context } as never),
    stop: () => extension.onDestroy!({} as never),
  };
}
const flush = () => vi.advanceTimersByTimeAsync(0);

it("uses the verified socket identity and never polls an idle subscription", async () => {
  const {
    authorization,
    channel,
    client,
    connection,
    current,
    deadline,
    subscribe,
    stop,
    service,
  } = await setup();
  const auth = createRealtimeAuthentication({
    secret: "auth".repeat(10),
    authorizeUser: vi.fn(),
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
  expect(connection.sendStateless).toHaveBeenCalledWith("unavailable");
  expect(current).not.toHaveBeenCalled();
  channel.status("SUBSCRIBED");
  await flush();
  expect(client).toHaveBeenCalledWith("verified");
  expect(current).toHaveBeenCalledWith({
    p_database_id: databaseId,
    p_table_id: undefined,
  });
  expect(connection.sendStateless).toHaveBeenLastCalledWith(revision("1"));
  channel.event(crypto.randomUUID());
  await vi.advanceTimersByTimeAsync(300000);
  expect(current).toHaveBeenCalledTimes(1);
  expect(deadline).toHaveBeenCalledTimes(1);
  expect(connection.close).not.toHaveBeenCalled();
  channel.event(databaseId);
  await flush();
  expect(current).toHaveBeenCalledTimes(2);
  expect(deadline).toHaveBeenCalledTimes(1);
  expect(connection.sendStateless).toHaveBeenCalledTimes(2);
  await subscribe();
  await flush();
  expect(connection.sendStateless).toHaveBeenCalledTimes(3);
  await auth.onDisconnect!({ context: { authorization } } as never);
  await stop();
  expect(service.removeChannel).toHaveBeenCalledWith(channel);
  expect(vi.getTimerCount()).toBe(0);
});

it("coalesces overlapping notifications and discards a superseded projection after a role change", async () => {
  const { channel, connection, current, deadline, subscribe, stop } =
    await setup();
  channel.status("SUBSCRIBED");
  const slow = Promise.withResolvers<{ data: string }>();
  current
    .mockReturnValueOnce(slow.promise)
    .mockResolvedValueOnce({ data: null });
  await subscribe();
  for (let i = 0; i < 8; i++) channel.event(databaseId);
  channel.event(null);
  expect(current).toHaveBeenCalledOnce();
  slow.resolve({ data: revision("2") });
  await flush();
  expect(current).toHaveBeenCalledTimes(2);
  expect(deadline).toHaveBeenCalledTimes(2);
  expect(connection.sendStateless.mock.calls).toEqual([["denied"]]);
  await stop();
});

it("discards a superseded denial and session deadline when access changes again", async () => {
  const { channel, connection, current, deadline, subscribe, stop } =
    await setup();
  channel.status("SUBSCRIBED");
  const slow = Promise.withResolvers<{ data: null }>();
  current.mockReturnValueOnce(slow.promise);
  deadline.mockResolvedValueOnce({ data: 0 });
  await subscribe();
  channel.event(null);
  slow.resolve({ data: null });
  await flush();
  expect(connection.sendStateless.mock.calls).toEqual([[revision("1")]]);
  expect(connection.close).not.toHaveBeenCalled();
  await stop();
});

it("treats failed RPCs as temporary even if they return null or an authorization message", async () => {
  const { channel, connection, current, subscribe, stop } = await setup();
  channel.status("SUBSCRIBED");
  current
    .mockResolvedValueOnce({ data: null, error: "private details" })
    .mockRejectedValueOnce(new Error("NOT_AUTHORIZED"));
  await subscribe();
  await flush();
  expect(connection.sendStateless.mock.calls).toEqual([["unavailable"]]);
  channel.event(databaseId);
  await flush();
  expect(connection.sendStateless).toHaveBeenCalledOnce();
  channel.event(databaseId);
  await flush();
  expect(connection.sendStateless).toHaveBeenLastCalledWith(revision("1"));
  expect(connection.close).not.toHaveBeenCalled();
  await stop();
});

it("reports confirmed access loss even when the other RPC fails", async () => {
  const { channel, connection, current, deadline, subscribe, stop } =
    await setup();
  channel.status("SUBSCRIBED");
  current.mockResolvedValueOnce({ data: null, error: null });
  deadline.mockRejectedValueOnce(new Error("offline"));
  await subscribe();
  await flush();
  expect(connection.sendStateless.mock.calls).toEqual([["denied"]]);
  channel.event(null);
  await flush();
  expect(connection.sendStateless).toHaveBeenLastCalledWith(revision("1"));
  current.mockRejectedValueOnce(new Error("offline"));
  deadline.mockResolvedValueOnce({ data: 0 });
  channel.event(null);
  await flush();
  expect(connection.sendStateless).toHaveBeenLastCalledWith("denied");
  expect(connection.close).toHaveBeenCalledOnce();
  await stop();
});

it("discards delayed responses while offline and after unsubscribe", async () => {
  const { channel, connection, current, subscribe, disconnect, stop } =
    await setup();
  channel.status("SUBSCRIBED");
  const slow = Promise.withResolvers<{ data: null }>();
  current.mockReturnValueOnce(slow.promise);
  await subscribe();
  channel.status("TIMED_OUT");
  slow.resolve({ data: null });
  await flush();
  expect(connection.sendStateless.mock.calls).toEqual([["unavailable"]]);
  await disconnect();
  await stop();
  const second = await setup();
  second.channel.status("SUBSCRIBED");
  const late = Promise.withResolvers<{ data: string }>();
  second.current.mockReturnValueOnce(late.promise);
  await second.subscribe();
  await second.disconnect();
  late.resolve({ data: revision("3") });
  second.channel.event(databaseId);
  await flush();
  expect(second.connection.sendStateless).not.toHaveBeenCalled();
  expect(second.current).toHaveBeenCalledOnce();
  await second.stop();
});

it("terminates at session expiry and discards a late projection", async () => {
  const { channel, connection, current, deadline, subscribe, stop } =
    await setup();
  channel.status("SUBSCRIBED");
  deadline.mockResolvedValueOnce({ error: "private database error" });
  await subscribe();
  await flush();
  expect(connection.sendStateless.mock.calls).toEqual([["unavailable"]]);
  deadline.mockResolvedValueOnce({ data: Date.now() + 5000 });
  channel.event(null);
  await flush();
  expect(connection.sendStateless).toHaveBeenLastCalledWith(revision("1"));
  const late = Promise.withResolvers<{ data: string }>();
  current.mockReturnValueOnce(late.promise);
  channel.event(databaseId);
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
  const { channel, connection, current, deadline, subscribe, stop } =
    await setup();
  channel.status("SUBSCRIBED");
  await subscribe();
  await flush();
  current.mockReturnValueOnce(new Promise(() => {}));
  deadline.mockResolvedValueOnce({ data: Date.now() + 1000 });
  channel.event(null);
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
  const { authorization, channel, connection, current, subscribe, stop } =
    await setup();
  authorization.expiresAt = Date.now() + 1000;
  channel.status("SUBSCRIBED");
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
  stalled.channel.status("SUBSCRIBED");
  const late = Promise.withResolvers<{ data: null }>();
  stalled.current.mockReturnValueOnce(late.promise);
  await stalled.subscribe();
  await vi.advanceTimersByTimeAsync(10000);
  late.resolve({ data: null });
  stalled.channel.event(null);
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
