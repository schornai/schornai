import type { Connection, Extension } from "@hocuspocus/server";
import {
  DatabaseAccessDeniedError,
  getDatabaseVisibleRevision,
} from "@schornio/aibox-database/database/getDatabaseVisibleRevision";
import {
  accessChanged,
  databaseChangesRoom,
} from "../documents/database/_protocol.ts";
import type { AuthenticationContext } from "./createRealtimeAuthentication.ts";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { getDatabaseNotificationVersion } from "@schornio/aibox-database/database/getDatabaseNotificationVersion";
import { getDatabaseSessionDeadline } from "@schornio/aibox-database/database/getDatabaseSessionDeadline";
import { parseDatabaseDocumentName } from "@schornio/aibox-database/database/_realtime";
import { z } from "zod";

type Authorization = AuthenticationContext["authorization"];

/** One authenticated connection owns one comparison. Neither the revision
 * nor the token is stored in the shared Yjs document. */
function observe(
  connection: Connection<AuthenticationContext>,
  view: { databaseId: string; tableId?: string },
  supabase: SupabaseClient,
  readVersion: () => Promise<string>,
) {
  const { authorization } = connection.context;
  let previous: string | undefined;
  let running = false;
  let pending = false;
  let checkSession = true;
  let closed = false;
  let version: string | undefined;
  let deadline = Infinity;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;

  function send(value: string) {
    if (closed || authorization.closed || value === previous) return;
    previous = value;
    connection.sendStateless(value);
  }

  function close() {
    closed = true;
    authorization.onRevalidate = undefined;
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
    return closed || authorization.closed || pending;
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
  function invalidate(access: boolean) {
    if (closed || authorization.closed) return;
    if (access) checkSession = true;
    pending = true;
    if (!running) void check();
  }

  // Capture the baseline before the first projection. Changes through another
  // server or outside the app are reconciled during normal room authorization.
  // Losing the optimization must never prevent an authoritative user read.
  async function reconcile(subscribe = false) {
    const next = await readVersion().catch(() => undefined);
    if (closed || authorization.closed) return;
    const changed = !next || version !== next;
    version = next;
    if (subscribe) previous = undefined;
    if (subscribe || changed || previous === "unavailable") invalidate(true);
  }
  authorization.onRevalidate = () => reconcile();
  return {
    close,
    databaseId: view.databaseId,
    invalidate,
    subscribe: () => reconcile(true),
  };
}

/** Only authenticated writers can signal a change. Projections always use the
 * signed token of the receiving connection, even for an administrative edit. */
export function createDatabaseExtension(options: {
  createUserClient: (token: string) => SupabaseClient;
  supabaseServiceRole: SupabaseClient;
}): Extension<AuthenticationContext> {
  const listeners = new Map<Authorization, ReturnType<typeof observe>>();
  return {
    onDestroy() {
      for (const listener of listeners.values()) listener.close();
      listeners.clear();
      return Promise.resolve();
    },
    onDisconnect({ context }) {
      listeners.get(context.authorization)?.close();
      listeners.delete(context.authorization);
      return Promise.resolve();
    },
    async onStateless({ connection, documentName, payload }) {
      const auth = (connection.context as AuthenticationContext | undefined)
        ?.authorization;
      if (!auth || auth.closed || auth.expiresAt <= Date.now()) return;
      if (documentName === databaseChangesRoom) {
        if (!auth.worker) return;
        const all = payload === accessChanged;
        const id = all
          ? undefined
          : z.uuid().toLowerCase().safeParse(payload).data;
        if (!all && !id) return;
        for (const listener of listeners.values()) {
          if (all || listener.databaseId === id) listener.invalidate(all);
        }
        connection.sendStateless("ok");
        return;
      }
      if (payload !== "subscribe") return;
      const view = parseDatabaseDocumentName(documentName);
      if (
        !view ||
        auth.worker ||
        !auth.token.startsWith("User ") ||
        !connection.readOnly
      )
        return;
      let listener = listeners.get(auth);
      if (!listener) {
        listener = observe(
          connection,
          view,
          options.createUserClient(auth.token.slice(5)),
          () => getDatabaseNotificationVersion(view.databaseId, options),
        );
        listeners.set(auth, listener);
      }
      await listener.subscribe();
    },
  };
}
