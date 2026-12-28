import { afterEach, expect, it, vi } from "vitest";
import { Server } from "@hocuspocus/server";
import { HocuspocusProviderWebsocket } from "@hocuspocus/provider";
import { Database } from "@hocuspocus/extension-database";
import { createRealtimeAuthentication } from "../packages/realtime/src/server/createRealtimeAuthentication";
import { createTaskCoordinatorExtension } from "../packages/realtime/src/server/createTaskCoordinatorExtension";
import { ServerRealtimeProvider } from "../packages/realtime/src/server/ServerRealtimeProvider";
import { TaskQueue } from "../packages/realtime/src/documents/taskQueue/TaskQueue";
import { TaskCoordinator } from "../packages/realtime/src/documents/taskQueue/TaskCoordinator";
import { getTaskQueueDocumentName } from "../packages/realtime/src/documents/taskQueue/_utils";
import { getTaskQueue } from "../packages/realtime/src/documents/taskQueue/getTaskQueue";
import { addTask } from "../packages/realtime/src/documents/taskQueue/addTask";
import { requestTaskCoordinator } from "../packages/realtime/src/documents/taskQueue/requestTaskCoordinator";
import { decodeTaskValue } from "../packages/realtime/src/documents/taskQueue/_taskCodec";
import type { Task } from "../packages/realtime/src/documents/taskQueue/_types";
import { taskClaimStore } from "./helpers/task-claims";
import { getChatDocumentName } from "../packages/realtime/src/documents/chat/_utils";
import { queueChat } from "../packages/realtime/src/documents/chat/queueChat";
const secret = "task-coordinator-test-secret-32-characters";
const token = `Worker ${secret}` as const;
const servers: Server[] = [];
const sockets: HocuspocusProviderWebsocket[] = [];
const providers: ServerRealtimeProvider[] = [];
const stops: AbortController[] = [];
afterEach(async () => {
  stops.splice(0).forEach((stop) => stop.abort());
  providers.splice(0).forEach((p) => {
    p.provider.destroy();
    p.document.destroy();
  });
  sockets.splice(0).forEach((socket) => socket.destroy());
  for (const server of servers.splice(0)) await server.destroy();
});
async function start(
  store: ReturnType<typeof taskClaimStore>,
  persisted = new Map<string, Uint8Array>(),
) {
  const server = new Server({
    address: "127.0.0.1",
    port: 0,
    quiet: true,
    stopOnSignals: false,
    debounce: 0,
    extensions: [
      createRealtimeAuthentication({
        secret,
        authorizeUser: async () => ({
          permission: "read_write",
          expiresAt: Date.now() + 60_000,
        }),
      }),
      new Database({
        fetch: async ({ documentName }) => persisted.get(documentName) ?? null,
        store: async ({ documentName, state }) => {
          persisted.set(documentName, state);
        },
      }),
      createTaskCoordinatorExtension(store.options),
    ],
  });
  servers.push(server);
  await server.listen();
  return server;
}
function socket(server: Server) {
  const value = new HocuspocusProviderWebsocket({ url: server.webSocketURL });
  sockets.push(value);
  return { websocketProvider: value };
}
async function producer(server: Server, serverToken = token) {
  const provider = new ServerRealtimeProvider({
    documentName: getTaskQueueDocumentName(),
    serverToken,
    websocketProvider: socket(server),
  });
  providers.push(provider);
  await provider.waitForSynced();
  return provider;
}
it("starts only one handler when two real worker connections race", async () => {
  const store = taskClaimStore();
  const server = await start(store);
  const source = await producer(server);
  addTask(source.document, {
    id: crypto.randomUUID(),
    state: "pending",
    type: "model-do-generate",
    parameters: { modelId: "model" },
    requiredCapabilities: [],
  } as any);
  await source.waitForSynced();
  const started = Promise.withResolvers<void>();
  const finish = Promise.withResolvers<void>();
  let count = 0;
  const runs = [0, 1].map(() => {
    const stop = new AbortController();
    stops.push(stop);
    const worker = new TaskQueue("model-do-generate", {
      capabilities: [],
      serverToken: token,
      websocketProvider: socket(server),
      workerIdentifier: "same-name-on-two-machines",
    });
    return worker.handleTask(
      async () => {
        count++;
        started.resolve();
        await finish.promise;
        stop.abort();
        return {} as any;
      },
      { abortSignal: stop.signal },
    );
  });
  try {
    await started.promise;
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(count).toBe(1);
    expect(store.records.size).toBe(1);
  } finally {
    finish.resolve();
    stops.forEach((stop) => stop.abort());
    await Promise.all(runs);
  }
  expect([...store.records.values()][0]?.state).toBe("finished");
});
function enqueueChats(source: ServerRealtimeProvider, count: number): string[] {
  const ids = Array.from({ length: count }, () => crypto.randomUUID());
  const agentId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  for (const id of ids) {
    addTask(source.document, {
      id,
      state: "pending",
      type: "chat",
      parameters: { agentId, activityId: id, userId, userClaims: [] },
      requiredCapabilities: [],
    });
  }
  return ids;
}
function chatQueue(
  server: Server,
  workerIdentifier: string,
  websocketProvider = socket(server),
) {
  return new TaskQueue("chat", {
    capabilities: [],
    concurrency: 4,
    serverToken: token,
    websocketProvider,
    workerIdentifier,
  });
}
it("processes four chats on one worker and claims the fifth when a slot opens", async () => {
  const server = await start(taskClaimStore());
  const source = await producer(server);
  const ids = enqueueChats(source, 5);
  const stop = new AbortController();
  const finishFirst = Promise.withResolvers<void>();
  const finishOthers = Promise.withResolvers<void>();
  const started: string[] = [];
  const run = chatQueue(server, "worker").handleTask(
    async (task) => {
      started.push(task.id);
      await (task.id === ids[0] ? finishFirst : finishOthers).promise;
    },
    { abortSignal: stop.signal },
  );
  try {
    await vi.waitFor(
      () => {
        expect(started).toHaveLength(4);
        const pending = getTaskQueue(source.document)
          .tasks.toArray()
          .filter((task) => task.state === "pending");
        expect(pending.map((task) => task.id)).toEqual(ids.slice(4));
      },
      { timeout: 5000 },
    );
    finishFirst.resolve();
    await vi.waitFor(() => expect(started.toSorted()).toEqual(ids.toSorted()), {
      timeout: 5000,
    });
  } finally {
    finishFirst.resolve();
    finishOthers.resolve();
    stop.abort();
    await run;
  }
});
it("shares a burst between two workers and favors the less loaded one on new arrivals", async () => {
  const store = taskClaimStore();
  const server = await start(store);
  const source = await producer(server);
  let initial: string[] = [];
  const claim = vi.spyOn(TaskCoordinator.prototype, "claim");
  const stop = new AbortController();
  const releaseA = Promise.withResolvers<void>();
  const finish = Promise.withResolvers<void>();
  const started = { a: [] as string[], b: [] as string[] };
  const runs = (["a", "b"] as const).map((worker) =>
    chatQueue(server, worker).handleTask(
      async (task) => {
        started[worker].push(task.id);
        await (worker === "a" && initial.includes(task.id) ? releaseA : finish)
          .promise;
      },
      { abortSignal: stop.signal },
    ),
  );
  try {
    await vi.waitFor(() =>
      expect(claim.mock.calls.map(([, , worker]) => worker)).toEqual(
        expect.arrayContaining(["a", "b"]),
      ),
    );
    initial = enqueueChats(source, 4);
    await vi.waitFor(
      () => {
        expect(started.a).toHaveLength(2);
        expect(started.b).toHaveLength(2);
      },
      { timeout: 5000 },
    );
    releaseA.resolve();
    await vi.waitFor(() =>
      expect(
        started.a.every((id) => store.records.get(id)?.state === "finished"),
      ).toBe(true),
    );
    const next = enqueueChats(source, 2);
    await vi.waitFor(() => expect(started.a.slice(2)).toEqual(next), {
      timeout: 5000,
    });
    expect(started.b).toHaveLength(2);
  } finally {
    releaseA.resolve();
    finish.resolve();
    stop.abort();
    await Promise.all(runs);
    claim.mockRestore();
  }
});
it("fills available slots when a backlog contains short jobs", async () => {
  const server = await start(taskClaimStore());
  const source = await producer(server);
  const ids = enqueueChats(source, 50);
  const stop = new AbortController();
  let active = 0;
  let peak = 0;
  let completed = 0;
  const run = chatQueue(server, "short-jobs").handleTask(
    async () => {
      peak = Math.max(peak, ++active);
      await new Promise((resolve) => setTimeout(resolve, 70));
      active--;
      completed++;
    },
    { abortSignal: stop.signal },
  );
  try {
    await vi.waitFor(() => expect(completed).toBe(ids.length), {
      timeout: 8000,
    });
    expect(peak).toBe(4);
  } finally {
    stop.abort();
    await run;
  }
});
it("keeps a running worker processing new jobs after reconnecting to an older queue snapshot", async () => {
  const store = taskClaimStore();
  const original = await start(store);
  const source = await producer(original);
  const [first] = enqueueChats(source, 1);
  const transport = socket(original);
  const stop = new AbortController();
  const worker = chatQueue(original, "surviving-worker", transport);
  const handled: string[] = [];
  let observedTasks: ReturnType<typeof getTaskQueue>["tasks"] | undefined;
  const run = worker.handleTask(
    async (task, _signal, document) => {
      handled.push(task.id);
      observedTasks = getTaskQueue(document).tasks;
    },
    { abortSignal: stop.signal },
  );
  try {
    await vi.waitFor(() =>
      expect(observedTasks?.get(0)?.state).toBe("finished"),
    );

    // The restarted server retained the durable claim but its queue snapshot
    // predates the first job. Only the worker survives the transport change.
    const restored = await start(store);
    const nextSource = await producer(restored);
    const [next] = enqueueChats(nextSource, 1);
    await nextSource.waitForSynced();
    transport.websocketProvider.setConfiguration({
      url: restored.webSocketURL,
    });
    transport.websocketProvider.webSocket!.close();

    await vi.waitFor(
      () => expect(store.records.get(next)?.state).toBe("finished"),
      {
        timeout: 5000,
      },
    );
    expect(handled).toEqual([first, next]);
    expect(
      getTaskQueue(nextSource.document)
        .tasks.toArray()
        .map((task) => task.id),
    ).not.toContain(first);
  } finally {
    stop.abort();
    await run;
  }
});
it("abandons a disconnected claim and uses a free slot after the queue document reconnects", async () => {
  const store = taskClaimStore();
  const server = await start(store);
  const [first] = enqueueChats(await producer(server), 1);
  const transport = socket(server);
  const stop = new AbortController();
  const release = Promise.withResolvers<void>();
  const handled: string[] = [];
  let firstSignal: AbortSignal | undefined;
  const run = chatQueue(server, "worker", transport).handleTask(
    async (task, signal) => {
      handled.push(task.id);
      if (task.id === first) {
        firstSignal = signal;
        await release.promise;
      }
    },
    { abortSignal: stop.signal },
  );
  try {
    await vi.waitFor(() => expect(firstSignal).toBeDefined());
    const sharedSocket = transport.websocketProvider.webSocket;
    server.hocuspocus.closeConnections(getTaskQueueDocumentName());
    await vi.waitFor(() =>
      expect(firstSignal?.reason?.message).toBe("TASK_LEASE_LOST"),
    );
    const [next] = enqueueChats(await producer(server), 1);
    await vi.waitFor(
      () => expect(store.records.get(next)?.state).toBe("finished"),
      {
        timeout: 5000,
      },
    );
    expect(transport.websocketProvider.webSocket).toBe(sharedSocket);
    expect(handled).toEqual([first, next]);
  } finally {
    release.resolve();
    stop.abort();
    await run;
  }
  expect(store.records.get(first)?.state).toBe("claimed");
});
it("restores a crashed owner's claim after a real server restart without executing it again", async () => {
  const store = taskClaimStore();
  const persisted = new Map<string, Uint8Array>();
  let server = await start(store, persisted);
  let source = await producer(server);
  const id = crypto.randomUUID();
  addTask(source.document, {
    id,
    state: "pending",
    type: "model-do-generate",
    parameters: { modelId: "model" },
    requiredCapabilities: [],
  } as any);
  await source.waitForSynced();
  const response = await requestTaskCoordinator(source.provider, {
    action: "claim",
    type: "model-do-generate",
    capabilities: [],
    worker: "crashed",
  });
  const claimed = decodeTaskValue<Extract<Task, { state: "claimed" }>>(
    response.task!,
  );
  source.provider.destroy();
  source.document.destroy();
  sockets.forEach((value) => value.destroy());
  await server.destroy();
  store.records.get(id)!.expires_at = new Date(Date.now() - 1).toISOString();
  server = await start(store, persisted);
  source = await producer(server);
  expect(
    getTaskQueue(source.document)
      .tasks.toArray()
      .find((task) => task.id === id),
  ).toMatchObject({ state: "error", error: "TASK_WORKER_LOST" });
  expect(
    (
      await requestTaskCoordinator(source.provider, {
        action: "claim",
        type: "model-do-generate",
        capabilities: [],
        worker: "replacement",
      })
    ).task,
  ).toBeUndefined();
  expect(
    (
      await requestTaskCoordinator(source.provider, {
        action: "finish",
        taskId: id,
        token: claimed.claimToken!,
      })
    ).accepted,
  ).toBe(false);
});
it("does not accept worker commands from a user-authorized document connection", async () => {
  const store = taskClaimStore();
  const server = await start(store);
  const source = await producer(server, "User test-user" as any);
  const stop = new AbortController();
  const waiting = requestTaskCoordinator(
    source.provider,
    {
      action: "claim",
      type: "chat",
      capabilities: [],
      worker: "pretend-worker",
    },
    stop.signal,
  );
  await new Promise((resolve) => setTimeout(resolve, 50));
  stop.abort();
  await expect(waiting).rejects.toMatchObject({ name: "AbortError" });
  expect(
    store.supabase.rpc.mock.calls.some(
      ([name]) => name === "claim_background_task",
    ),
  ).toBe(false);
});

it("releases a single chat slot while waiting for a file and reacquires it before continuing", async () => {
  const server = await start(taskClaimStore());
  const source = await producer(server);
  const [withFile, textOnly] = enqueueChats(source, 2);
  const stop = new AbortController();
  const fileReady = Promise.withResolvers<void>();
  const textStarted = Promise.withResolvers<void>();
  const finishText = Promise.withResolvers<void>();
  const order: string[] = [];
  const run = new TaskQueue("chat", {
    capabilities: [],
    serverToken: token,
    websocketProvider: socket(server),
    workerIdentifier: "single",
  }).handleTask(
    async (task, _signal, _doc, whileWaiting) => {
      if (task.id === withFile) {
        await whileWaiting(() => fileReady.promise);
        order.push("file");
      } else {
        expect(task.id).toBe(textOnly);
        textStarted.resolve();
        await finishText.promise;
        order.push("text");
      }
    },
    { abortSignal: stop.signal },
  );
  try {
    await vi.waitFor(() =>
      expect(
        getTaskQueue(source.document)
          .tasks.toArray()
          .filter((task) => task.state === "claimed"),
      ).toHaveLength(2),
    );
    await textStarted.promise;
    fileReady.resolve();
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(order).toEqual([]);
    finishText.resolve();
    await vi.waitFor(() => expect(order).toEqual(["text", "file"]));
  } finally {
    fileReady.resolve();
    finishText.resolve();
    stop.abort();
    await run;
  }
});

it("admits one concurrent recording and acknowledges a retry without changing its generation", async () => {
  const server = await start(taskClaimStore());
  const taskQueue = await producer(server);
  const parameters = {
    agentId: "agent",
    activityId: crypto.randomUUID(),
    userId: "user",
    userClaims: [],
    voice: { path: "a.webm", duration: 1, peaks: [] },
  };
  const chats = [0, 1].map(
    () =>
      new ServerRealtimeProvider({
        documentName: getChatDocumentName(parameters),
        serverToken: token,
        websocketProvider: socket(server),
      }),
  );
  providers.push(...chats);
  await Promise.all(chats.map((chat) => chat.waitForSynced()));
  const send = (i: number, path: string) =>
    queueChat(
      { ...parameters, voice: { ...parameters.voice, path } },
      { chat: chats[i]!, taskQueue },
    );
  const results = await Promise.allSettled([
    send(0, "a.webm"),
    send(1, "b.webm"),
  ]);
  expect(
    results.filter((result) => result.status === "fulfilled"),
  ).toHaveLength(1);
  expect(results.find((result) => result.status === "rejected")).toMatchObject({
    reason: new Error("CHAT_BUSY"),
  });
  await send(1, results[0]!.status === "fulfilled" ? "a.webm" : "b.webm");
  await vi.waitFor(() => {
    const tasks = getTaskQueue(taskQueue.document).tasks.toArray();
    expect(tasks).toHaveLength(1);
    expect(chats[0]!.document.getMap("state").get("generationId")).toBe(
      tasks[0]!.id,
    );
  });
});

import { manageLocalModels } from "../packages/realtime/src/server/manageLocalModels";
it("serializes inventory requests through the worker-only coordinator and acknowledges completion", async () => {
  const store = taskClaimStore();
  const run = vi.fn().mockResolvedValue(undefined);
  const server = await start({
    ...store,
    options: { ...store.options, manageLocalModels: run },
  });
  const target = { serverToken: token, websocketProvider: socket(server) };
  await manageLocalModels({ action: "refresh-local-models" }, target);
  await manageLocalModels(
    { action: "delete-local-model", id: "m", digest: "one" },
    target,
  );
  expect(run).toHaveBeenCalledTimes(2);
  expect(run).toHaveBeenLastCalledWith(
    expect.objectContaining({
      action: "delete-local-model",
      id: "m",
      digest: "one",
    }),
  );
  run.mockRejectedValueOnce(new Error("private"));
  await expect(
    manageLocalModels({ action: "refresh-local-models" }, target),
  ).rejects.toThrow("TASK_COORDINATOR_UNAVAILABLE");
  const user = await producer(server, "User viewer" as any);
  await expect(
    requestTaskCoordinator(
      user.provider,
      { action: "delete-local-model", id: "m", digest: "one" },
      AbortSignal.timeout(100),
    ),
  ).rejects.toThrow();
  expect(run).toHaveBeenCalledTimes(3);
});
