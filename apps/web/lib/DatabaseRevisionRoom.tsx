"use client";

import { useEffectEvent, useLayoutEffect, useState } from "react";
import { RealtimeRoom } from "@/lib/RealtimeRoom";
import { getDatabaseDocumentName } from "@schornio/aibox-package-database/database/_realtime";
import { useHocuspocusProvider } from "@hocuspocus/provider-react";

type Listener = {
  onRevision: (revision: string | null) => void;
  onDenied?: () => void;
};
type Room = {
  name: string;
  report: (payload: string | null) => void;
};
const revisionPattern = /^[a-f0-9]{64}\.[a-f0-9]{64}$/;
const retryDelays = [15_000, 30_000];

function Subscription({ report }: Pick<Room, "report">) {
  const provider = useHocuspocusProvider();
  useLayoutEffect(() => {
    let active = false;
    function disconnect() {
      if (!active) return;
      active = false;
      report(null);
    }
    function denied() {
      active = false;
      report("denied");
    }
    function sync({ state }: { state: boolean }) {
      if (!state) return disconnect();
      if (active) return;
      active = true;
      // Give a normal reconnect its full response window, even if the
      // previous room had almost timed out while waiting for sync.
      report(null);
      provider.sendStateless("subscribe");
    }
    function status({ status }: { status: string }) {
      if (status !== "connected") disconnect();
    }
    function receive({ payload }: { payload: string }) {
      if (!active || document.hidden || !navigator.onLine) return;
      report(payload);
    }
    provider.on("stateless", receive);
    provider.on("synced", sync);
    provider.on("status", status);
    provider.on("close", disconnect);
    provider.on("authenticationFailed", denied);
    if (provider.isSynced) sync({ state: true });
    else report(null);
    return () => {
      active = false;
      provider.off("stateless", receive);
      provider.off("synced", sync);
      provider.off("status", status);
      provider.off("close", disconnect);
      provider.off("authenticationFailed", denied);
    };
  }, [provider, report]);
  return null;
}

/** Keep this room mounted independently of the protected view. A resumed
 * page gets a fresh subscription so delayed traffic for the previous one
 * cannot re-enable content. Identity comes from the authenticated socket. */
export function DatabaseRevisionRoom({
  databaseId,
  tableId,
  onRevision,
  onDenied,
}: Listener & { databaseId: string; tableId?: string }) {
  const [room, setRoom] = useState<Room>();
  const notify = useEffectEvent(onRevision);
  const discard = useEffectEvent(() => onDenied?.());
  useLayoutEffect(() => {
    let current: string | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    function pause() {
      current = undefined;
      clearTimeout(retry);
      attempts = 0;
      notify(null);
      setRoom(undefined);
    }
    function open() {
      if (document.hidden || !navigator.onLine) return pause();
      const name = getDatabaseDocumentName({
        databaseId,
        subscriptionId: crypto.randomUUID(),
        tableId,
      });
      current = name;
      function report(payload: string | null) {
        if (current !== name) return;
        const revision =
          payload && revisionPattern.test(payload) ? payload : null;
        notify(revision);
        clearTimeout(retry);
        if (revision) {
          attempts = 0;
        } else if (payload === "denied") {
          attempts = retryDelays.length;
          discard();
        } else if (payload !== "unavailable") {
          // A temporary "unavailable" can recover on this subscription.
          // A room that never synced or closed on an otherwise healthy
          // shared socket needs a fresh subscription instead.
          const delay = retryDelays[attempts];
          if (delay === undefined) return;
          retry = setTimeout(() => {
            attempts++;
            open();
          }, delay);
        }
      }
      report(null);
      setRoom({ name, report });
    }
    function resume() {
      if (document.hidden || !navigator.onLine) return pause();
      if (!current) open();
    }
    window.addEventListener("offline", pause);
    window.addEventListener("pagehide", pause);
    window.addEventListener("online", resume);
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", resume);
    resume();
    return () => {
      current = undefined;
      clearTimeout(retry);
      window.removeEventListener("offline", pause);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("online", resume);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [databaseId, tableId]);

  return room ? (
    <RealtimeRoom name={room.name}>
      <Subscription report={room.report} />
    </RealtimeRoom>
  ) : null;
}
