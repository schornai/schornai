"use client";

import { useEffectEvent, useLayoutEffect, useState } from "react";
import { RealtimeRoom } from "@/lib/RealtimeRoom";
import { getDatabaseDocumentName } from "@schornio/aibox-package-database/database/_realtime";
import { useHocuspocusProvider } from "@hocuspocus/provider-react";

type Listener = {
  onRevision: (revision: string | null) => void;
  onDenied?: () => void;
};
const revisionPattern = /^[a-f0-9]{64}\.[a-f0-9]{64}$/;

function Subscription({ onRevision, onDenied }: Listener) {
  const provider = useHocuspocusProvider();
  const report = useEffectEvent(onRevision);
  const discard = useEffectEvent(() => onDenied?.());
  useLayoutEffect(() => {
    let active = false;
    let timeout: ReturnType<typeof setTimeout>;
    function disconnect() {
      active = false;
      clearTimeout(timeout);
      report(null);
    }
    function denied() {
      disconnect();
      discard();
    }
    function sync({ state }: { state: boolean }) {
      if (!state) return disconnect();
      if (active) return;
      active = true;
      timeout = setTimeout(disconnect, 10_000);
      provider.sendStateless("subscribe");
    }
    function status({ status }: { status: string }) {
      if (status !== "connected") disconnect();
    }
    function receive({ payload }: { payload: string }) {
      if (!active || document.hidden || !navigator.onLine) return;
      clearTimeout(timeout);
      if (payload === "denied") discard();
      // An unavailable feed can recover on the same connection. Never
      // treat a missing, malformed or unverified revision as a match.
      report(revisionPattern.test(payload) ? payload : null);
    }
    provider.on("stateless", receive);
    provider.on("synced", sync);
    provider.on("status", status);
    provider.on("close", disconnect);
    provider.on("authenticationFailed", denied);
    disconnect();
    if (provider.isSynced) sync({ state: true });
    return () => {
      active = false;
      clearTimeout(timeout);
      provider.off("stateless", receive);
      provider.off("synced", sync);
      provider.off("status", status);
      provider.off("close", disconnect);
      provider.off("authenticationFailed", denied);
    };
  }, [provider]);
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
  const [name, setName] = useState<string>();
  const suspend = useEffectEvent(() => onRevision(null));
  useLayoutEffect(() => {
    let open = false;
    function pause() {
      open = false;
      suspend();
      setName(undefined);
    }
    function resume() {
      if (document.hidden || !navigator.onLine) return pause();
      if (open) return;
      open = true;
      suspend();
      setName(
        getDatabaseDocumentName({
          databaseId,
          subscriptionId: crypto.randomUUID(),
          tableId,
        }),
      );
    }
    window.addEventListener("offline", pause);
    window.addEventListener("pagehide", pause);
    window.addEventListener("online", resume);
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", resume);
    resume();
    return () => {
      window.removeEventListener("offline", pause);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("online", resume);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [databaseId, tableId]);

  return name ? (
    <RealtimeRoom name={name}>
      <Subscription onRevision={onRevision} onDenied={onDenied} />
    </RealtimeRoom>
  ) : null;
}
