import { ServerRealtimeProvider } from "@schornio/aibox-realtime/server/ServerRealtimeProvider";
import { ServerRealtimeWebsocketProvider } from "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider";
import { TaskQueue } from "@schornio/aibox-realtime/documents/taskQueue/TaskQueue";
import { createTaskOllama } from "../_utils/createTaskOllama.ts";

export async function modelDoGenerateWorker({
  concurrency,
  token,
  workerIdentifier,
  capabilitiesChanged,
  modelIdentifiers,
}: {
  concurrency?: number;
  token: string;
  workerIdentifier: string;
  capabilitiesChanged?: EventTarget;
  modelIdentifiers: () => string[];
}) {
  const websocketProvider = new ServerRealtimeWebsocketProvider();
  const serverToken = ServerRealtimeProvider.getServerToken(token);

  const taskQueue = new TaskQueue("model-do-generate", {
    capabilities: () => Promise.resolve([...modelIdentifiers(), "router-v1"]),
    capabilitiesChanged,
    concurrency,
    serverToken,
    websocketProvider,
    workerIdentifier,
  });

  await taskQueue.handleTask(async (claimedTask, abortSignal) => {
    const { modelId, ...options } = claimedTask.parameters;
    const model = createTaskOllama(abortSignal)(modelId);
    const result = await model.doGenerate({ ...options, abortSignal });
    return result;
  });
}
