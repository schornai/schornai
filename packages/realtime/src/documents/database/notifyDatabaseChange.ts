import { accessChanged, databaseChangesRoom } from "./_protocol.ts";
import { ServerRealtimeProvider } from "../../server/ServerRealtimeProvider.ts";
import { ServerRealtimeWebsocketProvider } from "../../server/ServerRealtimeWebsocketProvider.ts";
import { getRealtimeServerToken } from "../../server/getRealtimeServerToken.ts";

/** Call only after a committed write. Omit the ID for changes to access or
 * multiple databases. A missed notification must never cause a write retry. */
export async function notifyDatabaseChange(databaseId?: string) {
  try {
    const signal = AbortSignal.timeout(2_000);
    await using room = new ServerRealtimeProvider({
      disposalAbortSignal: signal,
      documentName: databaseChangesRoom,
      serverToken: getRealtimeServerToken(),
      websocketProvider: new ServerRealtimeWebsocketProvider(),
    });
    await room.waitForSynced({ abortSignal: signal });
    // A stateless message has no Yjs sync acknowledgement. Keep the provider
    // attached until Hocuspocus has scheduled the comparisons.
    const { provider } = room;
    await new Promise<void>((resolve, reject) => {
      signal.throwIfAborted();
      const finish = (ok: boolean) => {
        signal.removeEventListener("abort", failed);
        provider.off("stateless", received);
        provider.off("close", failed);
        if (ok) resolve();
        else reject(new Error("DATABASE_NOTIFICATION_UNAVAILABLE"));
      };
      const failed = () => finish(false);
      const received = ({ payload }: { payload: string }) =>
        finish(payload === "ok");
      provider.on("stateless", received);
      provider.on("close", failed);
      signal.addEventListener("abort", failed, { once: true });
      provider.sendStateless(databaseId ?? accessChanged);
    });
  } catch {
    // Reauthorization and a fresh subscription both reconcile missed writes.
    // eslint-disable-next-line no-console
    console.warn("DATABASE_NOTIFICATION_UNAVAILABLE");
  }
}
