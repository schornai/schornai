"use client";
import { useEffect, useState } from "react";
import { useHocuspocusProvider } from "@hocuspocus/provider-react";

export function useRealtimeRoomConnected() {
  const provider = useHocuspocusProvider();
  const [connected, setConnected] = useState(provider.isSynced);
  useEffect(() => {
    const update = ({ status }: { status: string }) =>
      setConnected(status === "connected" && provider.isSynced);
    const synced = ({ state }: { state: boolean }) => setConnected(state);
    // A room can close while the shared socket stays open. Hocuspocus
    // clears isSynced in that case without emitting a negative synced event.
    const disconnected = () => setConnected(false);
    provider.on("status", update);
    provider.on("synced", synced);
    provider.on("close", disconnected);
    provider.on("authenticationFailed", disconnected);
    synced({ state: provider.isSynced });
    return () => {
      provider.off("status", update);
      provider.off("synced", synced);
      provider.off("close", disconnected);
      provider.off("authenticationFailed", disconnected);
    };
  }, [provider]);
  return connected;
}
