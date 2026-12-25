"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { HocuspocusProviderWebsocketComponentProps } from "@hocuspocus/provider-react";
import { createRealtimeConnection } from "./realtimeLifecycle";
import { createRealtimeSession } from "./supabase/use-session-token";
import { useRouter } from "next/navigation";

type RealtimeContext = {
  connection: ReturnType<typeof createRealtimeConnection>;
  session: ReturnType<typeof createRealtimeSession>;
};
const context = createContext<RealtimeContext | undefined>(undefined);

export function RealtimeProvider({
  children,
  url,
  websocketProvider,
}: HocuspocusProviderWebsocketComponentProps) {
  // A connection belongs to the active rooms, not to a render or an effect
  // on their parent. This also handles Activity's child-first effect restart.
  const connection = useMemo(
    () => createRealtimeConnection({ url, websocketProvider }),
    [url, websocketProvider],
  );

  // All rooms share one renewal. A changed token replaces their providers,
  // while the socket, documents and local drafts keep their identities.
  const router = useRouter();
  const [session] = useState(() =>
    createRealtimeSession(() => router.refresh()),
  );
  const value = useMemo(() => ({ connection, session }), [connection, session]);
  return <context.Provider value={value}>{children}</context.Provider>;
}

export function useRealtimeConnection() {
  const connection = useContext(context);
  if (!connection) throw new Error("RealtimeRoom requires a RealtimeProvider");
  return connection;
}
