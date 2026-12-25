import { once } from "node:events";
import { runInNewContext } from "node:vm";
import { MessageChannel, type MessagePort } from "node:worker_threads";
import { expect, it, onTestFinished, vi } from "vitest";
import { sdkSource } from "../../apps/web/lib/htmlSdk/client";

const location = new URL(
  "https://box.test:3003/api/storage-file/preview/grant/site%20one.html",
);

// Evaluate the exact classic script in a separate global with a simulated parent.
// Transfer real ports to exercise concurrent replies and port shutdown.
function frame() {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const window = new EventTarget();
  const calls: {
    envelope: { payload: string; type: string; preview: string };
    origin: string;
    port: MessagePort;
    closed: Promise<unknown[]>;
  }[] = [];
  const parent = {
    postMessage(
      envelope: (typeof calls)[number]["envelope"],
      origin: string,
      ports: MessagePort[],
    ) {
      const [port] = structuredClone(ports, { transfer: ports });
      if (!port || ports.length !== 1) throw Error("Expected one reply port");
      calls.push({ envelope, origin, port, closed: once(port, "message") });
    },
  };
  const sdk = runInNewContext(sdkSource + "\nwindow.schornai", {
    MessageChannel,
    window,
    location,
    parent,
    setTimeout,
    clearTimeout,
  });
  const hide = () => window.dispatchEvent(new Event("pagehide"));
  onTestFinished(() => {
    hide();
    for (const { port } of calls) port.close();
  });
  function requests() {
    return calls.map(({ envelope, origin }) => {
      expect(origin).toBe(location.origin);
      expect(envelope).toEqual({
        type: "schornai:sdk",
        preview: location.pathname,
        payload: expect.any(String),
      });
      return JSON.parse(envelope.payload);
    });
  }
  async function expectClosed() {
    for (const { closed } of calls) expect(await closed).toEqual(["close"]);
    expect(vi.getTimerCount()).toBe(0);
  }
  return { calls, sdk, requests, hide, expectClosed };
}

it("sends user and table requests to the preview origin and keeps out-of-order results separate", async () => {
  const { sdk, calls, requests, expectClosed } = frame();
  const table = sdk.table("films");
  const values = { title: "Über den Dächern", watched: false, year: null };
  const results = Promise.all([
    sdk.user("me").get(),
    table.list(),
    table.list({ limit: 5, offset: 10 }),
    table.get("r"),
    table.create(values),
    table.update("r", values),
    table.delete("r"),
  ]);
  expect(requests()).toEqual([
    { resource: "me", op: "user.get" },
    { resource: "films", op: "table.list" },
    { resource: "films", op: "table.list", limit: 5, offset: 10 },
    { resource: "films", op: "table.get", rowId: "r" },
    { resource: "films", op: "table.create", values },
    { resource: "films", op: "table.update", rowId: "r", values },
    { resource: "films", op: "table.delete", rowId: "r" },
  ]);
  const replies = [
    { name: "Anna" },
    { rows: [] },
    { nextOffset: 15 },
    null,
    { id: "r" },
    true,
    undefined,
  ];
  for (const [index, { port }] of Array.from(calls.entries()).reverse())
    port.postMessage({ value: replies[index] });
  expect(await results).toEqual(replies);
  await expectClosed();
});

const path = "folder/notes.txt";
const media = "audio.wav";
const binary = { base64: "YWJj", mimeType: "audio/wav" };
const replacement = {
  ...binary,
  expectedUpdatedAtISO: "2026-01-01T10:00:00.000Z",
};
const edit = { text: "next", expectedText: "first" };

it.each([
  ["list", [], { path: "" }],
  ["list", ["folder"], { path: "folder" }],
  ["read", [path], { path }],
  ["read", [media, "base64"], { path: media, format: "base64" }],
  [
    "create",
    [
      path,
      { text: "first", op: "table.delete", path: "other", resource: "other" },
    ],
    { path, text: "first" },
  ],
  ["create", [media, binary], { path: media, ...binary }],
  ["update", [path, edit], { path, ...edit }],
  ["update", [media, replacement], { path: media, ...replacement }],
  ["delete", [path], { path }],
  ["mkdir", ["subfolder"], { path: "subfolder" }],
  ["transcribe", [media], { path: media }],
  ["transcript", [media], { path: media }],
] as const)(
  "sends files.%s with the selected resource and path (%#)",
  async (method, args, expected) => {
    const { sdk, calls, requests, expectClosed } = frame();
    const result = sdk.files("docs")[method](...args);
    expect(requests()).toEqual([
      { resource: "docs", op: "files." + method, ...expected },
    ]);
    calls[0]!.port.postMessage({ value: "ok" });
    expect(await result).toBe("ok");
    await expectClosed();
  },
);

it("delivers invalidations without data, then reports a terminal subscription error exactly once", async () => {
  const { sdk, calls, requests, expectClosed } = frame();
  const callback = vi.fn();
  const subscription = sdk.table("films").subscribe(callback);
  expect(requests()).toEqual([{ resource: "films", op: "table.subscribe" }]);
  const { port } = calls[0]!;
  port.postMessage({ subscribed: true });
  const stop = await subscription;
  expect(stop).toBeTypeOf("function");
  expect(vi.getTimerCount()).toBe(0);
  port.postMessage({ changed: true, value: "not part of the notification" });
  port.postMessage({ error: "SESSION_EXPIRED" });
  port.postMessage({ changed: true });
  await expectClosed();
  expect(callback.mock.calls).toEqual([
    [],
    [
      expect.objectContaining({
        code: "SESSION_EXPIRED",
        message: "SESSION_EXPIRED",
      }),
    ],
  ]);
});

it("unsubscribes a folder independently and cleans up the remaining ports on pagehide", async () => {
  const { sdk, calls, requests, hide, expectClosed } = frame();
  const callback = vi.fn();
  const first = sdk.files("docs").subscribe(callback);
  const second = sdk.table("films").subscribe(callback);
  expect(requests()).toEqual([
    { resource: "docs", op: "files.subscribe" },
    { resource: "films", op: "table.subscribe" },
  ]);
  for (const { port } of calls) port.postMessage({ subscribed: true });
  const [stop] = await Promise.all([first, second]);
  stop();
  expect(await calls[0]!.closed).toEqual(["close"]);
  calls[0]!.port.postMessage({ changed: true });
  hide();
  await expectClosed();
  expect(callback).not.toHaveBeenCalled();
});

it("rejects initial denials without invoking the change callback", async () => {
  const { sdk, calls, expectClosed } = frame();
  const callback = vi.fn();
  const subscription = sdk.files("docs").subscribe(callback);
  calls[0]!.port.postMessage({ error: "DENIED" });
  await expect(subscription).rejects.toMatchObject({ code: "DENIED" });
  await expectClosed();
  expect(callback).not.toHaveBeenCalled();
});

it("times out pending requests after two minutes and closes the reply port", async () => {
  const { sdk, expectClosed } = frame();
  const pending = expect(sdk.user("me").get()).rejects.toMatchObject({
    code: "TIMEOUT",
  });
  vi.advanceTimersByTime(119999);
  expect(vi.getTimerCount()).toBe(1);
  vi.advanceTimersByTime(1);
  await pending;
  await expectClosed();
});

it("fails locally for invalid callbacks and non-serializable input", async () => {
  const { sdk, calls } = frame();
  expect(() => sdk.table("films").subscribe(null)).toThrow("Expected callback");
  await expect(sdk.table("films").create({ year: 1n })).rejects.toMatchObject({
    code: "INVALID_REQUEST",
  });
  expect(calls).toHaveLength(0);
  expect(vi.getTimerCount()).toBe(0);
});
