import type { LocalModelCommand } from "../documents/taskQueue/_protocol.ts";
import { ServerRealtimeProvider } from "./ServerRealtimeProvider.ts";
import { ServerRealtimeWebsocketProvider } from "./ServerRealtimeWebsocketProvider.ts";
import { getRealtimeServerToken } from "./getRealtimeServerToken.ts";
import { getTaskQueueDocumentName } from "../documents/taskQueue/_utils.ts";
import { requestTaskCoordinator } from "../documents/taskQueue/requestTaskCoordinator.ts";

/** Callers must authorize a global admin, or a machine reporting an install
 * (refresh only). The realtime runtime owns the connection and the inventory. */
export async function manageLocalModels(
  command: LocalModelCommand,
  context?: {
    serverToken: `Worker ${string}`;
    websocketProvider: ServerRealtimeWebsocketProvider;
  },
) {
  await using queue = new ServerRealtimeProvider({
    documentName: getTaskQueueDocumentName(),
    serverToken: context?.serverToken ?? getRealtimeServerToken(),
    websocketProvider:
      context?.websocketProvider ?? new ServerRealtimeWebsocketProvider(),
  });
  await queue.waitForSynced({ abortSignal: AbortSignal.timeout(10000) });
  await requestTaskCoordinator(queue.provider, command);
}
