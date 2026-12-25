"use client";
import type { ObservedTable, Reply, SdkApproval } from "./dispatch";
import {
  type RefObject,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  type SdkDetails,
  type SdkLogEntry,
  type SdkTableLog,
  describeRequest,
} from "./log";
import type { SdkSubscription } from "./Subscriptions";
import { storageHtmlSdk } from "../../app/_actions/storageHtmlSdk";
import { useAction } from "next-safe-action/hooks";
import { watchSdkSession } from "./renewal";

type Pending = {
  approval: SdkApproval;
  accept: () => void;
  reject: () => void;
  failed?: boolean;
};
type Preview = {
  url: string;
  sdk?: { id: string; key: string; expires: number };
};

export function useHtmlSdk(
  frame: RefObject<HTMLIFrameElement | null>,
  preview?: Preview,
) {
  const [entries, setEntries] = useState<SdkLogEntry[]>([]);
  const [subscriptions, setSubscriptions] = useState<SdkSubscription[]>([]);
  // An opaque HTML document may keep old values even after unsubscribing.
  // Monitor every table whose values have crossed the message port.
  const [delivered, setDelivered] = useState<Record<string, ObservedTable>>({});
  const [revoked, setRevoked] = useState(false);
  const [current, setCurrent] = useState<Record<string, string | null>>({});
  const watched = new Map<string, ObservedTable>();
  for (const { observed } of subscriptions)
    if (observed) watched.set(observed.tableId, observed);
  for (const observed of Object.values(delivered))
    watched.set(observed.tableId, observed);
  const snapshots = [...watched.values()];
  function onRevision(
    { tableId, revision }: ObservedTable,
    next: string | null,
  ) {
    setCurrent((previous) =>
      (previous[tableId] ?? null) === next
        ? previous
        : { ...previous, [tableId]: next },
    );
    if (!next || next === revision || next === current[tableId]) return;
    const listeners = subscriptions.filter(
      (s) => s.observed?.tableId === tableId,
    );
    // An opaque document cannot be trusted to purge cached values after
    // an identity or policy change. Never replay scripts automatically.
    if (
      delivered[tableId] &&
      (next.split(".")[0] !== revision.split(".")[0] || !listeners.length)
    )
      return setRevoked(true);
    for (const listener of listeners) listener.notify();
  }
  const suspended = snapshots.some(
    ({ tableId, revision }) => current[tableId] !== revision,
  );
  const waiting = Object.values(delivered).some(
    ({ tableId, revision }) =>
      current[tableId] && current[tableId] !== revision,
  );
  useLayoutEffect(() => {
    if (!waiting || revoked) return;
    // A changed row may no longer be readable. Give subscribed frames a
    // bounded opportunity to replace their contents with a fresh read.
    const timeout = setTimeout(() => setRevoked(true), 10_000);
    return () => clearTimeout(timeout);
  }, [waiting, revoked]);
  const denyTable = useRef<((tableId: string) => void) | null>(null);
  const stillChanged = useEffectEvent((observed?: ObservedTable) => {
    if (!observed) return true;
    const { tableId, revision } = observed;
    const next = current[tableId];
    return !!next && next !== (delivered[tableId]?.revision ?? revision);
  });
  const acceptSnapshot = useEffectEvent((observed: ObservedTable) => {
    const { tableId, revision } = observed;
    const previous = delivered[tableId];
    const live = current[tableId];
    if (
      previous &&
      previous.revision.split(".")[0] !== revision.split(".")[0]
    ) {
      setRevoked(true);
      return false;
    }
    // A late response cannot restore data after disconnect or replace
    // an invalidated snapshot with another out-of-date read.
    if (
      (live === null && watched.has(tableId)) ||
      (previous && live && live !== previous.revision && live !== revision)
    )
      return false;
    setDelivered((prev) => ({ ...prev, [tableId]: observed }));
    return true;
  });
  const [pending, setPending] = useState<Pending>();
  const { executeAsync, isPending } = useAction(storageHtmlSdk);
  const run = useEffectEvent(
    async (
      payload: string,
      requestId: string,
      confirmation?: string,
      reject?: boolean,
    ) => {
      const sdk = preview?.sdk;
      if (!sdk) return;
      const result = await executeAsync({
        confirmation,
        id: sdk.id,
        key: sdk.key,
        payload,
        reject,
        requestId,
      });
      return result?.data?.kind === "renewed" ? undefined : result?.data;
    },
  );
  const { executeAsync: renewSession } = useAction(storageHtmlSdk);
  const requestRenewal = useEffectEvent(
    async (subscriptions: string[], requestId: string) => {
      const sdk = preview?.sdk;
      if (!sdk) return;
      const result = await renewSession({
        id: sdk.id,
        key: sdk.key,
        requestId,
        subscriptions,
      });
      return result?.data;
    },
  );
  const [navigated, setNavigated] = useState(false);
  const url = preview?.url;
  const expires = preview?.sdk?.expires;
  useLayoutEffect(() => {
    if (!url || revoked) return;
    let ended = navigated;
    const ports = new Map<
      MessagePort,
      { alias?: string; fail: (error: string) => void }
    >();
    const listeners = new Map<
      MessagePort,
      {
        alias: string;
        changed: (since?: number) => void;
        observed?: ObservedTable;
      }
    >();
    function dispose(error = "SESSION_EXPIRED") {
      ended = true;
      ports.forEach(({ fail }) => fail(error));
    }
    // Track disclosure synchronously. A denial can arrive after postMessage
    // but before React commits the new snapshot.
    const disclosed = new Set<string>();
    function invalidate(tableId?: string) {
      if (tableId ? disclosed.has(tableId) : disclosed.size) setRevoked(true);
    }
    denyTable.current = (tableId) => {
      if (disclosed.has(tableId)) {
        setRevoked(true);
        return dispose();
      }
      // Before the first read, drop only this table's listeners and any
      // in-flight replies that could repopulate the frame after denial.
      const aliases = new Set<string>();
      for (const { alias, observed } of listeners.values())
        if (observed?.tableId === tableId) aliases.add(alias);
      for (const { alias, fail } of ports.values())
        if (alias && aliases.has(alias)) fail("DENIED");
    };
    function log(entry: SdkLogEntry) {
      setEntries((current) => [entry, ...current.slice(0, 99)]);
    }
    const session =
      expires && !navigated
        ? watchSdkSession(expires, async () => {
            const requestId = crypto.randomUUID();
            const active = [...listeners];
            const started = Date.now();
            let status: SdkLogEntry["status"] = "failed";
            let error: string | undefined;
            try {
              const reply = await requestRenewal(
                active.map(([, listener]) => listener.alias),
                requestId,
              );
              if (ended) return;
              if (reply?.kind === "error") {
                error = reply.error;
                status = error === "DENIED" ? "denied" : "expired";
                invalidate();
                dispose(error);
                return;
              }
              if (reply?.kind !== "renewed") throw new Error("RENEWAL_FAILED");
              status = "success";
              for (const [port, listener] of active) {
                if (!listeners.has(port)) continue;
                if (reply.denied.includes(listener.alias))
                  ports.get(port)?.fail("DENIED");
                else listener.changed(started);
              }
              return reply.expires;
            } finally {
              if (!ended || error)
                log({
                  details: { count: active.length },
                  durationMs: Date.now() - started,
                  error,
                  id: requestId,
                  operation: "session.renew",
                  requestId,
                  status,
                  time: new Date().toTimeString().slice(0, 8),
                });
            }
          })
        : undefined;
    // Serialize challenges so another request cannot replace a visible proposal.
    let queue = Promise.resolve();
    function receive(event: MessageEvent) {
      if (
        event.origin !== "null" ||
        !frame.current?.contentWindow ||
        event.source !== frame.current.contentWindow ||
        event.data?.type !== "schornai:sdk" ||
        event.data.preview !== url
      )
        return;
      if (!event.ports[0]) return;
      const port = event.ports[0];
      const payload: string = event.data.payload;
      const id = crypto.randomUUID();
      const summary = describeRequest(payload);
      let started = Date.now();
      let details: SdkDetails = summary.details ?? {};
      let table: SdkTableLog | undefined;
      async function invoke(confirmation?: string, reject?: boolean) {
        if (!session || !(await session.ready()) || !ports.has(port)) return;
        const reply = await run(payload, id, confirmation, reject);
        if (reply?.details) details = { ...details, ...reply.details };
        const resolved = reply?.table;
        if (resolved && ports.has(port)) {
          // Name the original request once the server authorizes it. Keep
          // the reviewed proposal even if the user later declines it.
          if (!table) {
            setEntries((entries) =>
              entries.map((entry) =>
                entry.requestId === id && entry.status === "pending"
                  ? { ...entry, table: resolved }
                  : entry,
              ),
            );
          }
          table = resolved;
        }
        return reply;
      }
      function record(status: SdkLogEntry["status"], error?: string) {
        log({
          ...summary,
          details,
          durationMs: Date.now() - started,
          error,
          id: crypto.randomUUID(),
          requestId: id,
          status,
          table,
          time: new Date().toTimeString().slice(0, 8),
        });
      }
      record("pending");
      let timer: ReturnType<typeof setTimeout> | undefined;
      let cancel: (() => void) | undefined;
      let subscribed = false;
      function close() {
        clearTimeout(timer);
        listeners.delete(port);
        ports.delete(port);
        port.close();
        cancel?.();
        if (subscribed)
          setSubscriptions((list) => list.filter((s) => s.id !== id));
      }
      function fail(error = "FAILED") {
        if (!ended && error === "SESSION_EXPIRED") invalidate();
        else if (!ended && subscribed && error === "DENIED") {
          const observed = listeners.get(port)?.observed;
          if (observed) invalidate(observed.tableId);
        }
        record(
          error === "SESSION_EXPIRED"
            ? "expired"
            : error === "DENIED"
              ? "denied"
              : "failed",
          error,
        );
        port.postMessage({ error });
        close();
      }
      if (!expires) return fail("DENIED");
      if (ended || !session) return fail("SESSION_EXPIRED");
      if (typeof payload !== "string" || payload.length > 524288)
        return fail("INVALID_REQUEST");
      if (ports.size >= 32) return fail("BUSY");
      ports.set(port, { alias: summary.resource, fail });
      port.onmessage = () => {
        record(subscribed ? "unsubscribed" : "denied");
        close();
      };
      function confirm(approval: SdkApproval) {
        return new Promise<Reply | undefined>((resolve) => {
          let accepted = false;
          let failure: Reply | undefined;
          function finish(reply?: Reply) {
            cancel = undefined;
            setPending((current) =>
              current?.approval === approval ? undefined : current,
            );
            resolve(reply);
          }
          cancel = () =>
            finish(accepted ? failure : { error: "DENIED", kind: "error" });
          const reject = () => {
            if (!accepted && ports.has(port))
              void invoke(approval.confirmation, true).catch(() => undefined);
            cancel?.();
          };
          const accept = () => {
            if (accepted || !ports.has(port)) return;
            accepted = true;
            record("approved");
            void invoke(approval.confirmation)
              .catch(() => undefined)
              .then((reply) => {
                if (reply?.kind === "result" || reply?.kind === "subscribed")
                  return finish(reply);
                if (!ports.has(port)) return;
                setPending((current) =>
                  current?.approval === approval
                    ? { ...current, failed: true }
                    : current,
                );
                failure = reply?.kind === "error" ? reply : undefined;
              });
          };
          setPending({ accept, approval, reject });
        });
      }
      let checking = false;
      let dirty = false;
      let notificationPending = false;
      function changed(since = started) {
        notificationPending = false;
        clearTimeout(timer);
        if (!ports.has(port)) return;
        started = since;
        record("changed");
        port.postMessage({ changed: true });
      }
      function notify() {
        notificationPending = true;
        if (checking) {
          dirty = true;
          return;
        }
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (!ports.has(port)) return;
          if (!stillChanged(listeners.get(port)?.observed)) return;
          // A renewal rechecks all current listeners and emits a catch-up
          // signal itself, so no additional subscription call is needed.
          if (session?.ready() !== true) return;
          checking = true;
          started = Date.now();
          // Recheck identity, source manifest and target before every signal.
          void invoke()
            .then((reply) => {
              if (!ports.has(port)) return;
              if (!reply) return session.recover();
              if (reply.kind === "error") return fail(reply.error);
              if (reply.kind !== "subscribed") return fail("DENIED");
              if (!stillChanged(listeners.get(port)?.observed)) return;
              if (reply.observed)
                setSubscriptions((list) =>
                  list.map((item) =>
                    item.id === id
                      ? { ...item, observed: reply.observed }
                      : item,
                  ),
                );
              changed();
            })
            .catch(() => session.recover())
            .finally(() => {
              checking = false;
              if (dirty && ports.has(port)) notify();
              dirty = false;
            });
        }, 100);
      }
      queue = queue
        .then(async () => {
          if (!ports.has(port)) return;
          let reply: Reply | undefined = await invoke();
          if (!ports.has(port)) return;
          if (reply?.kind === "approval") reply = await confirm(reply);
          if (!ports.has(port)) return;
          if (!reply || reply.kind === "approval") return fail();
          if (reply.kind === "error") return fail(reply.error);
          if (reply.kind === "subscribed") {
            if (!summary.resource) return fail("INVALID_REQUEST");
            record("subscribed");
            subscribed = true;
            const { resource, observed } = reply;
            listeners.set(port, {
              alias: summary.resource,
              changed: (since) => {
                // Renewing credentials is not a table change. Catch up only
                // if a visible notification arrived during the renewal.
                if (
                  !observed ||
                  (notificationPending && stillChanged(observed))
                )
                  changed(since);
              },
              observed,
            });
            setSubscriptions((list) => [
              ...list,
              { id, notify, observed, resource },
            ]);
            port.postMessage({ subscribed: true });
          } else {
            const { observed } = reply;
            if (observed) {
              if (!acceptSnapshot(observed)) return fail("DENIED");
              disclosed.add(observed.tableId);
            }
            record("success");
            port.postMessage({ value: reply.value });
            close();
          }
        })
        .catch(() => {
          if (ports.has(port)) fail();
        });
    }
    window.addEventListener("message", receive);
    return () => {
      denyTable.current = null;
      window.removeEventListener("message", receive);
      session?.stop();
      dispose();
    };
  }, [frame, url, expires, navigated, revoked]);
  return {
    disable: () => setNavigated(true),
    entries,
    isPending,
    onDenied: (tableId: string) => denyTable.current?.(tableId),
    onRevision,
    pending,
    revoked,
    snapshots,
    subscriptions,
    suspended,
  };
}
