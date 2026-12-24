import type { Connection, Extension } from "@hocuspocus/server";
import {
  DatabaseAccessDeniedError,
  getDatabaseVisibleRevision,
} from "@schornio/aibox-database/database/getDatabaseVisibleRevision";
import type { AuthenticationContext } from "./createRealtimeAuthentication.ts";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { getDatabaseSessionDeadline } from "@schornio/aibox-database/database/getDatabaseSessionDeadline";
import { parseDatabaseDocumentName } from "@schornio/aibox-database/database/_realtime";
import { watchDatabases } from "@schornio/aibox-database/database/watchDatabases";

type Authorization = AuthenticationContext["authorization"];

/** One authenticated connection owns one comparison. Neither the revision
 * nor the token is stored in the shared Yjs document. */
function observe(
  connection: Connection<AuthenticationContext>,
  view: { databaseId: string; tableId?: string },
  supabase: SupabaseClient,
) {
  const { authorization } = connection.context;
  let previous: string | undefined;
  let running = false;
  let pending = false;
  let checkSession = true;
  let closed = false;
  let suspended = false;
  let deadline = Infinity;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;

  function send(value: string) {
    if (closed || authorization.closed || value === previous) return;
    previous = value;
    connection.sendStateless(value);
  }

  function suspend() {
    suspended = true;
    pending = false;
    checkSession = true;
    send("unavailable");
  }

  function close() {
    closed = true;
    clearTimeout(expiry);
    clearTimeout(timeout);
  }

  function terminate(reason: "denied" | "unavailable") {
    if (closed || authorization.closed) return;
    send(reason);
    close();
    connection.close(
      reason === "denied"
        ? { code: 4401, reason: "Unauthorized" }
        : { code: 1013, reason: "Unavailable" },
    );
  }

  function outdated() {
    return closed || authorization.closed || suspended || pending;
  }

  function scheduleExpiry() {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return terminate("denied");
    if (deadline >= authorization.expiresAt) return;
    expiry = setTimeout(scheduleExpiry, Math.min(2_147_483_647, remaining));
    expiry.unref();
  }

  // Enforce a shorter session even while its projection is still pending.
  async function checkDeadline() {
    if (!checkSession) return;
    const limit = await getDatabaseSessionDeadline({ supabase });
    if (outdated()) return;
    deadline = limit;
    checkSession = false;
    clearTimeout(expiry);
    scheduleExpiry();
  }

  async function check() {
    running = true;
    // Invalidate a slow reply if an event, disconnect or access change
    // overtook it. Bursts need at most one more read after the current one.
    while (pending && !closed && !authorization.closed) {
      pending = false;
      timeout = setTimeout(() => terminate("unavailable"), 10_000);
      timeout.unref();
      // One failed RPC must not mask a confirmed denial from the other.
      const [revision, session] = await Promise.allSettled([
        getDatabaseVisibleRevision(view.databaseId, { supabase }, view.tableId),
        checkDeadline(),
      ]);
      clearTimeout(timeout);
      if (outdated()) continue;
      if (deadline <= Date.now()) return terminate("denied");
      // A JWT refresh can resume the same session.
      if (authorization.expiresAt <= Date.now())
        return terminate("unavailable");
      if (
        revision.status === "rejected" &&
        revision.reason instanceof DatabaseAccessDeniedError
      )
        send("denied");
      else if (session.status === "rejected" || revision.status === "rejected")
        send("unavailable");
      else send(revision.value);
    }
    running = false;
  }
  return {
    close,
    databaseId: view.databaseId,
    invalidate(access: boolean, subscribe = false) {
      suspended = false;
      if (subscribe) previous = undefined;
      if (access) checkSession = true;
      pending = true;
      if (!running) void check();
    },
    suspend,
  };
}

/** The service role only receives wake-ups. All projections are evaluated
 * with the same signed user token that authenticated this document. */
export function createDatabaseExtension(options: {
  createUserClient: (token: string) => SupabaseClient;
  supabaseServiceRole: SupabaseClient;
}): Extension<AuthenticationContext> {
  const listeners = new Map<Authorization, ReturnType<typeof observe>>();
  let stop: ReturnType<typeof watchDatabases> | undefined;
  let ready = false;
  return {
    async onDestroy() {
      ready = false;
      for (const listener of listeners.values()) listener.close();
      listeners.clear();
      await stop?.();
    },
    onDisconnect({ context }) {
      listeners.get(context.authorization)?.close();
      listeners.delete(context.authorization);
      return Promise.resolve();
    },
    onListen() {
      stop = watchDatabases(options, (id) => {
        if (id === null) {
          ready = false;
          for (const listener of listeners.values()) listener.suspend();
          return;
        }
        if (id === undefined) ready = true;
        if (!ready) return;
        for (const listener of listeners.values()) {
          if (id === undefined || id === listener.databaseId)
            listener.invalidate(id === undefined);
        }
      });
      return Promise.resolve();
    },
    onStateless({ connection, documentName, payload }) {
      if (payload !== "subscribe") return Promise.resolve();
      const view = parseDatabaseDocumentName(documentName);
      const auth = (connection.context as AuthenticationContext | undefined)
        ?.authorization;
      if (
        !view ||
        !auth ||
        auth.worker ||
        auth.closed ||
        !auth.token.startsWith("User ") ||
        auth.expiresAt <= Date.now() ||
        !connection.readOnly
      )
        return Promise.resolve();
      let listener = listeners.get(auth);
      if (!listener) {
        listener = observe(
          connection,
          view,
          options.createUserClient(auth.token.slice(5)),
        );
        listeners.set(auth, listener);
      }
      if (ready) listener.invalidate(true, true);
      else listener.suspend();
      return Promise.resolve();
    },
  };
}
