// @vitest-environment jsdom
import { client } from "./client-setup";
import {
  rooms,
  latestRoom,
  initialRevision,
  changedRevision,
  newAccess,
} from "./database-revision-room";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StorageHtmlFrame } from "../../apps/web/app/_components/StorageHtmlFrame";
import { htmlStorage } from "../../apps/web/.storybook/storage-html-preview-fixtures";
import type { SdkSubscription } from "../../apps/web/lib/htmlSdk/Subscriptions";

vi.mock("@/lib/RealtimeRoom", async () => ({
  RealtimeRoom: (await import("./database-revision-room")).TestRevisionRoom,
}));
vi.mock("../../apps/web/app/_actions/storageHtmlPreview", () => ({
  storageHtmlPreview: vi.fn(),
}));
vi.mock("../../apps/web/app/_actions/storageHtmlSdk", () => ({
  storageHtmlSdk: vi.fn(),
}));
vi.mock("@/lib/htmlSdk/Subscriptions", () => ({
  Subscriptions: ({ subscriptions }: { subscriptions: SdkSubscription[] }) => (
    <button onClick={subscriptions[0]?.notify}>Notify</button>
  ),
}));
const url = "/api/storage-file/preview/test/index.html";
const sdk = {
  id: crypto.randomUUID(),
  key: crypto.randomUUID(),
  expires: Date.now() + 900000,
};
const table = {
  type: "table",
  tableId: crypto.randomUUID(),
  databaseId: crypto.randomUUID(),
  access: "ask",
};
const read = { op: "table.list", resource: "films" };
const columnId = crypto.randomUUID();
const write = {
  op: "table.create",
  resource: "films",
  values: { [columnId]: "private title" },
};
const tableNames = { database: "Kino", name: "Filme" };
const newRow = [
  { name: "Titel", type: "text", value: null, next: "private title" },
];
const approval = {
  kind: "approval",
  confirmation: crypto.randomUUID(),
  mode: "ask",
  request: write,
  resource: table,
  target: "Kino / Filme",
  row: newRow,
  table: { ...tableNames, columns: ["Titel"], row: newRow },
};
const success = {
  kind: "result",
  value: { id: "row" },
  details: { access: "ask", columnIds: [columnId] },
};

beforeEach(() => {
  client.execute.mockReset();
  client.actionData = { url, sdk };
});
afterEach(() => {
  cleanup();
  rooms.clear();
  document.body.replaceChildren();
  client.actionData = undefined;
});

function mount() {
  const toolbar = document.createElement("span");
  document.body.append(toolbar);
  const view = render(
    <StorageHtmlFrame
      toolbar={toolbar}
      storage={htmlStorage}
      path="index.html"
    />,
  );
  const frame = view.container.querySelector("iframe")!;
  client.execute.mockClear();
  function send(request: unknown, options: MessageEventInit = {}) {
    const port = {
      close: vi.fn(),
      postMessage: vi.fn(),
      onmessage: undefined as (() => void) | undefined,
    };
    const event = new MessageEvent("message", {
      source: frame.contentWindow,
      origin: "null",
      data: {
        type: "schornai:sdk",
        preview: url,
        payload: JSON.stringify(request),
      },
      ...options,
    });
    Object.defineProperty(event, "ports", { value: [port] });
    act(() => {
      window.dispatchEvent(event);
    });
    return port;
  }
  return { send, frame, view };
}
it("binds replies to the active opaque frame and returns only data to it", async () => {
  const { send, frame } = mount();
  client.execute.mockResolvedValue({ data: success });
  send(read, { source: window });
  send(read, { origin: location.origin });
  send(read, { data: { type: "schornai:sdk", preview: "other.html" } });
  const port = send(read);
  await waitFor(() =>
    expect(port.postMessage).toHaveBeenCalledExactlyOnceWith({
      value: { id: "row" },
    }),
  );
  expect(client.execute).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ key: sdk.key, payload: JSON.stringify(read) }),
  );
  fireEvent.load(frame);
  fireEvent.load(frame);
  const next = send(read);
  expect(next.postMessage).toHaveBeenCalledWith({ error: "SESSION_EXPIRED" });
  expect(client.execute).toHaveBeenCalledTimes(1);
});

it("keeps the approved change in the local log, queues requests and sends only the result to the frame", async () => {
  const { send } = mount();
  client.execute
    .mockResolvedValueOnce({ data: approval })
    .mockResolvedValueOnce({ data: { ...success, table: approval.table } })
    .mockResolvedValue({
      data: {
        kind: "result",
        table: { ...tableNames, columns: ["Titel"] },
        value: { rows: [{ value: "read only" }] },
      },
    });
  const port = send(write);
  const queued = send(read);
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog.textContent).toContain("Kino / Filme");
  expect(dialog.textContent).toContain("private title");
  expect(dialog.textContent).toContain("Titel");
  expect(dialog.textContent).not.toContain(columnId);
  expect(dialog.textContent).not.toContain(table.tableId);
  expect(dialog.textContent).not.toContain("labelBefore");
  expect(client.execute).toHaveBeenCalledTimes(1);
  expect(port.postMessage).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "labelConfirm" }));
  await waitFor(() => expect(queued.postMessage).toHaveBeenCalledOnce());
  expect(client.execute.mock.calls[1][0]).toMatchObject({
    payload: JSON.stringify(write),
    confirmation: approval.confirmation,
    requestId: client.execute.mock.calls[0][0].requestId,
  });
  expect(port.postMessage).toHaveBeenCalledExactlyOnceWith({
    value: { id: "row" },
  });
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "labelLog" }));
  const log = await screen.findByRole("dialog");
  expect(log.textContent).toContain("labelApproved");
  fireEvent.click(
    screen.getByRole("button", { name: /table\.create.*labelSuccess/ }),
  );
  expect(await screen.findByText("labelSavedChange")).toBeTruthy();
  expect(log.textContent).toContain("private title");
  expect(log.textContent).not.toContain(columnId);
  expect(log.textContent).not.toContain(
    client.execute.mock.calls[0][0].requestId,
  );
  fireEvent.click(screen.getByRole("button", { name: "labelTechnical" }));
  expect(
    await screen.findByText(client.execute.mock.calls[0][0].requestId),
  ).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: /table\.list.*labelSuccess/ }),
  );
  expect(
    (await screen.findByText("labelColumns")).nextElementSibling?.textContent,
  ).toBe("Titel");
  expect(log.textContent).not.toContain("read only");
  expect(log.textContent).not.toContain(sdk.key);
  expect(log.textContent).not.toContain(approval.confirmation);
});

it("keeps a rejected proposal visible in the local log without reporting a saved change or leaking it to the frame", async () => {
  const { send } = mount();
  const rowId = crypto.randomUUID();
  const linkedId = crypto.randomUUID();
  const request = {
    ...write,
    op: "table.update",
    rowId,
    values: { [columnId]: true },
  };
  const row = [
    { name: "Jahr", type: "number", value: 1983 },
    { name: "Genre", type: "select", value: ["Drama", "Komödie"] },
    { name: "Titel", type: "text", value: "Das letzte Kino" },
    {
      name: "Poster",
      type: "attachment",
      value: [{ name: "plakat.png", path: "hidden/path" }],
    },
    { name: "Serie", type: "link", value: linkedId },
    { name: "Watchlist", type: "checkbox", value: false, next: true },
  ];
  client.execute
    .mockResolvedValueOnce({
      data: {
        ...approval,
        request,
        row,
        table: { ...tableNames, columns: ["Watchlist"], row },
      },
    })
    .mockResolvedValue({ data: { kind: "error", error: "DENIED" } });
  const port = send(request);
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog.textContent).toContain("Das letzte Kino");
  expect(dialog.textContent).toContain("1983");
  expect(dialog.textContent).toMatch(
    /Watchlist.*labelBefore.*labelNo.*labelAfter.*labelYes/,
  );
  fireEvent.click(screen.getByRole("button", { name: "labelMoreFields" }));
  expect(await screen.findByText("Drama, Komödie")).toBeTruthy();
  expect(dialog.textContent).toContain("plakat.png");
  expect(dialog.textContent).toContain("labelLinkedRow");
  for (const hidden of [
    columnId,
    table.tableId,
    table.databaseId,
    rowId,
    linkedId,
    "hidden/path",
    "true",
    "false",
  ])
    expect(dialog.textContent).not.toContain(hidden);
  fireEvent.click(screen.getByRole("button", { name: "labelReject" }));
  await waitFor(() =>
    expect(port.postMessage).toHaveBeenCalledExactlyOnceWith({
      error: "DENIED",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "labelLog" }));
  const log = await screen.findByRole("dialog");
  expect(log.textContent).not.toContain("Das letzte Kino");
  for (const status of ["labelDenied", "labelPending"]) {
    const entry = screen.getByRole("button", {
      name: new RegExp("table.update.*Kino / Filme.*Watchlist.*" + status),
    });
    fireEvent.click(entry);
  }
  await waitFor(() =>
    expect(screen.getAllByText("labelProposedChange")).toHaveLength(2),
  );
  expect(screen.getAllByText("Das letzte Kino")).toHaveLength(2);
  expect(log.textContent).toMatch(
    /Watchlist.*labelBefore.*labelNo.*labelAfter.*labelYes/,
  );
  expect(log.textContent).not.toContain("labelSavedChange");
  for (const key of [
    linkedId,
    rowId,
    columnId,
    "hidden/path",
    approval.confirmation,
  ])
    expect(log.textContent).not.toContain(key);
});

it("shows a proposed clear as an empty value and the current data for a deletion", async () => {
  const { send } = mount();
  const rowId = crypto.randomUUID();
  const clear = {
    ...write,
    op: "table.update",
    rowId,
    values: { [columnId]: null },
  };
  const remove = { resource: "films", op: "table.delete", rowId };
  const cell = { name: "Titel", type: "text", value: "Nachtzug" };
  client.execute
    .mockResolvedValueOnce({
      data: { ...approval, request: clear, row: [{ ...cell, next: null }] },
    })
    .mockResolvedValueOnce({ data: success })
    .mockResolvedValueOnce({
      data: { ...approval, request: remove, row: [cell] },
    });
  send(clear);
  const first = await screen.findByRole("alertdialog");
  expect(first.textContent).toMatch(/Nachtzug.*labelAfter.*labelEmpty/);
  fireEvent.click(screen.getByRole("button", { name: "labelConfirm" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  send(remove);
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog.textContent).toContain("descriptionRemoveRow");
  expect(dialog.textContent).toContain("Nachtzug");
  expect(dialog.textContent).not.toContain(rowId);
  expect(dialog.textContent).not.toContain("labelAfter");
});

it("declines the requested profile fields without sending any user data", async () => {
  const { send } = mount();
  const request = { op: "user.get", resource: "me" };
  client.execute
    .mockResolvedValueOnce({
      data: {
        ...approval,
        mode: "profile",
        request,
        resource: { type: "user", fields: ["email", "name"] },
      },
    })
    .mockResolvedValueOnce({ data: { kind: "error", error: "DENIED" } });
  const port = send(request);
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog.textContent).toContain("labelEmail");
  expect(dialog.textContent).toContain("labelName");
  fireEvent.click(screen.getByRole("button", { name: "labelReject" }));
  await waitFor(() =>
    expect(port.postMessage).toHaveBeenCalledExactlyOnceWith({
      error: "DENIED",
    }),
  );
  expect(client.execute.mock.calls[1][0]).toMatchObject({
    reject: true,
    confirmation: approval.confirmation,
  });
});

it("keeps a failed confirmation visible, blocks retries and sanitizes errors", async () => {
  const { send } = mount();
  client.execute
    .mockResolvedValueOnce({ data: approval })
    .mockRejectedValueOnce(Error("private backend error"));
  const port = send(write);
  fireEvent.click(await screen.findByRole("button", { name: "labelConfirm" }));
  expect((await screen.findByRole("alert")).textContent).toBe("errorWrite");
  expect(screen.queryByRole("button", { name: "labelConfirm" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "labelClose" }));
  await waitFor(() =>
    expect(port.postMessage).toHaveBeenCalledExactlyOnceWith({
      error: "FAILED",
    }),
  );
});

it("reauthorizes and coalesces subscription invalidations and tears down on close or revoked access", async () => {
  const { send } = mount();
  const listen = { op: "table.subscribe", resource: "films" };
  client.execute.mockResolvedValue({
    data: { kind: "subscribed", resource: table },
  });
  const port = send(listen);
  const notify = await screen.findByText("Notify");
  fireEvent.click(notify);
  fireEvent.click(notify);
  await waitFor(() =>
    expect(port.postMessage).toHaveBeenLastCalledWith({ changed: true }),
  );
  expect(client.execute).toHaveBeenCalledTimes(2);
  expect(port.postMessage).toHaveBeenCalledTimes(2);
  act(() => port.onmessage?.());
  expect(screen.queryByText("Notify")).toBeNull();
  const revoked = send(listen);
  const next = await screen.findByText("Notify");
  client.execute.mockResolvedValueOnce({
    data: { kind: "error", error: "DENIED" },
  });
  fireEvent.click(next);
  await waitFor(() =>
    expect(revoked.postMessage).toHaveBeenLastCalledWith({ error: "DENIED" }),
  );
  expect(screen.queryByText("Notify")).toBeNull();
});

it("rejects requests without a manifest and cancels outstanding decisions on unmount", async () => {
  client.actionData = { url };
  const first = mount();
  expect(first.send(read).postMessage).toHaveBeenCalledWith({
    error: "DENIED",
  });
  expect(client.execute).not.toHaveBeenCalled();
  first.view.unmount();
  client.actionData = { url, sdk };
  const { send, view } = mount();
  client.execute.mockResolvedValueOnce({ data: approval });
  const port = send(write);
  await screen.findByRole("alertdialog");
  view.unmount();
  expect(port.postMessage).toHaveBeenCalledExactlyOnceWith({
    error: "SESSION_EXPIRED",
  });
  expect(port.close).toHaveBeenCalledOnce();
});

const minute = 60_000;
const listening = { data: { kind: "subscribed", resource: table } };
const listen = { op: "table.subscribe", resource: "films" };
const renewed = (denied: string[] = []) => ({
  data: { kind: "renewed", expires: Date.now() + 15 * minute, denied },
});
function timedPreview() {
  vi.useFakeTimers();
  client.actionData = {
    url,
    sdk: { ...sdk, expires: Date.now() + 15 * minute },
  };
  return mount();
}
async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

const observed = {
  databaseId: table.databaseId,
  tableId: table.tableId,
  revision: initialRevision,
};
const observedRead = { data: { ...success, observed } };
const observedListener = { data: { ...listening.data, observed } };

it("discards one-off table data on confirmed denial even while disconnected", async () => {
  const { send, frame, view } = timedPreview();
  client.execute.mockResolvedValueOnce(observedRead);
  send(read);
  await advance(0);
  const room = latestRoom();
  room.receive(initialRevision);
  room.receive("unavailable");
  expect(frame.hidden).toBe(true);
  room.receive("denied");
  expect(view.container.querySelector("iframe")).toBeNull();
  expect(screen.getByText("errorLoad")).toBeTruthy();
  room.receive(initialRevision);
  expect(view.container.querySelector("iframe")).toBeNull();
});

it("ends only the denied table's listeners before its first read and drops late results", async () => {
  const { send, frame } = timedPreview();
  const result = Promise.withResolvers<typeof observedRead>();
  client.execute
    .mockResolvedValueOnce(observedListener)
    .mockResolvedValueOnce(observedListener)
    .mockResolvedValueOnce({
      data: { kind: "subscribed", resource: { type: "folder", path: "clips" } },
    })
    .mockReturnValueOnce(result.promise)
    .mockImplementationOnce(async () => renewed());
  const first = send(listen);
  const second = send(listen);
  const clips = send({ op: "files.subscribe", resource: "clips" });
  await advance(0);
  const room = latestRoom();
  room.receive(initialRevision);
  const stale = send(read);
  await advance(0);
  expect(client.execute).toHaveBeenCalledTimes(4);
  room.receive("denied");
  result.resolve(observedRead);
  await advance(0);
  for (const port of [first, second, stale]) {
    expect(port.postMessage).toHaveBeenLastCalledWith({ error: "DENIED" });
    expect(port.close).toHaveBeenCalledOnce();
  }
  expect(stale.postMessage).toHaveBeenCalledOnce();
  expect(frame.isConnected).toBe(true);
  expect(frame.hidden).toBe(false);
  await advance(14 * minute);
  expect(client.execute.mock.calls[4][0].subscriptions).toEqual(["clips"]);
  expect(clips.postMessage).toHaveBeenLastCalledWith({ changed: true });
  expect(clips.close).not.toHaveBeenCalled();
});

it("shares a private room per table and only signals a changed visible revision", async () => {
  const { send, frame } = timedPreview();
  client.execute
    .mockResolvedValueOnce(observedListener)
    .mockResolvedValueOnce(observedRead)
    .mockResolvedValueOnce({
      data: {
        ...listening.data,
        observed: { ...observed, revision: changedRevision },
      },
    })
    .mockResolvedValueOnce({
      data: {
        ...success,
        observed: { ...observed, revision: changedRevision },
      },
    });
  const listener = send(listen);
  const first = send(read);
  await advance(0);
  expect(first.postMessage.mock.calls).toEqual([[{ value: success.value }]]);
  expect(rooms.size).toBe(1);
  const room = latestRoom();
  expect(room.target).toMatchObject({
    databaseId: table.databaseId,
    tableId: table.tableId,
  });
  expect(room.sendStateless).toHaveBeenCalledExactlyOnceWith("subscribe");
  expect(frame.hidden).toBe(true);
  room.receive(initialRevision);
  expect(frame.hidden).toBe(false);
  await advance(30000);
  expect(client.execute).toHaveBeenCalledTimes(2);
  expect(listener.postMessage.mock.calls).toEqual([[{ subscribed: true }]]);
  room.receive(changedRevision);
  expect(frame.hidden).toBe(true);
  await advance(100);
  expect(listener.postMessage).toHaveBeenLastCalledWith({ changed: true });
  expect(frame.hidden).toBe(true);
  send(read);
  await advance(0);
  expect(frame.hidden).toBe(false);
  room.receive(changedRevision);
  await advance(1000);
  expect(client.execute).toHaveBeenCalledTimes(4);
});

it("keeps a stale callback result hidden and discards a frame that never refreshes its rows", async () => {
  const { send, frame, view } = timedPreview();
  client.execute
    .mockResolvedValueOnce(observedListener)
    .mockResolvedValueOnce(observedRead)
    .mockResolvedValueOnce(observedListener)
    .mockResolvedValueOnce(observedRead);
  send(listen);
  send(read);
  await advance(0);
  latestRoom().receive(initialRevision);
  latestRoom().receive(changedRevision);
  await advance(100);
  const stale = send(read);
  await advance(0);
  expect(stale.postMessage).toHaveBeenCalledWith({ error: "DENIED" });
  expect(frame.hidden).toBe(true);
  await advance(10000);
  expect(view.container.querySelector("iframe")).toBeNull();
});

it("discards pending signals and late reads while the private feed is unavailable", async () => {
  const { send, frame } = timedPreview();
  const check = Promise.withResolvers<typeof observedListener>();
  const result = Promise.withResolvers<typeof observedRead>();
  client.execute
    .mockResolvedValueOnce(observedListener)
    .mockResolvedValueOnce(observedRead)
    .mockReturnValueOnce(result.promise)
    .mockReturnValueOnce(check.promise);
  const listener = send(listen);
  send(read);
  await advance(0);
  const room = latestRoom();
  room.receive(initialRevision);
  const stale = send(read);
  await advance(0);
  room.receive(changedRevision);
  await advance(100);
  expect(client.execute).toHaveBeenCalledTimes(4);
  room.receive("unavailable");
  check.resolve(observedListener);
  result.resolve(observedRead);
  await advance(100);
  expect(stale.postMessage).toHaveBeenCalledExactlyOnceWith({
    error: "DENIED",
  });
  expect(listener.postMessage.mock.calls).toEqual([[{ subscribed: true }]]);
  expect(frame.hidden).toBe(true);
  room.receive(initialRevision);
  expect(frame.hidden).toBe(false);
  room.receive(changedRevision);
  room.receive("unavailable");
  await advance(200);
  expect(client.execute).toHaveBeenCalledTimes(4);
});

it("requires a fresh match for every observed table on reconnect and feed recovery", async () => {
  const { send, frame, view } = timedPreview();
  const second = { ...observed, tableId: crypto.randomUUID() };
  client.execute
    .mockResolvedValueOnce(observedRead)
    .mockResolvedValueOnce({ data: { ...success, observed: second } });
  send(read);
  send({ ...read, resource: "other" });
  await advance(0);
  const [first, other] = [...rooms.values()];
  expect(rooms.size).toBe(2);
  first!.receive(initialRevision);
  expect(frame.hidden).toBe(true);
  other!.receive(initialRevision);
  expect(frame.hidden).toBe(false);
  first!.receive("unavailable");
  other!.receive(initialRevision);
  expect(frame.hidden).toBe(true);
  first!.receive(initialRevision);
  expect(frame.hidden).toBe(false);
  fireEvent(window, new Event("offline"));
  expect(frame.hidden).toBe(true);
  await advance(8000);
  expect(client.execute).toHaveBeenCalledTimes(2);
  fireEvent(window, new Event("pageshow"));
  first!.receive(initialRevision);
  expect(frame.hidden).toBe(true);
  for (const room of [...rooms.values()].slice(2))
    room.receive(initialRevision);
  expect(frame.hidden).toBe(false);
  latestRoom().receive(changedRevision);
  expect(view.container.querySelector("iframe")).toBeNull();
  expect(screen.getByText("errorLoad")).toBeTruthy();
});

it("clears an already populated frame immediately when the SDK session ends", async () => {
  const { send, view } = timedPreview();
  client.execute.mockResolvedValueOnce(observedRead).mockResolvedValueOnce({
    data: { kind: "error", error: "SESSION_EXPIRED" },
  });
  send(read);
  await advance(0);
  latestRoom().receive(initialRevision);
  const retry = send(read);
  await advance(0);
  expect(retry.postMessage).toHaveBeenLastCalledWith({
    error: "SESSION_EXPIRED",
  });
  expect(view.container.querySelector("iframe")).toBeNull();
});

it("renews an observed table without signaling a change to an unchanged view", async () => {
  const { send, frame } = timedPreview();
  client.execute
    .mockResolvedValueOnce(observedListener)
    .mockImplementationOnce(async () => renewed());
  const port = send(listen);
  await advance(0);
  latestRoom().receive(initialRevision);
  await advance(14 * minute);
  expect(client.execute).toHaveBeenCalledTimes(2);
  expect(port.postMessage.mock.calls).toEqual([[{ subscribed: true }]]);
  expect(frame.hidden).toBe(false);
});

it("discards delivered rows on an identity or policy change without replaying frame scripts", async () => {
  const { send, view } = timedPreview();
  client.execute
    .mockResolvedValueOnce(observedListener)
    .mockResolvedValueOnce(observedRead);
  const port = send(listen);
  send(read);
  await advance(0);
  latestRoom().receive(newAccess);
  expect(view.container.querySelector("iframe")).toBeNull();
  expect(port.postMessage).toHaveBeenLastCalledWith({
    error: "SESSION_EXPIRED",
  });
  expect(port.close).toHaveBeenCalledTimes(1);
  await advance(4000);
  expect(client.execute).toHaveBeenCalledTimes(2);
});

it("renews before expiry, preserves the iframe and listener, then continues receiving realtime invalidations", async () => {
  const { send, frame, view } = timedPreview();
  const original = frame.contentWindow;
  client.execute
    .mockResolvedValueOnce(listening)
    .mockImplementationOnce(async () => renewed())
    .mockResolvedValueOnce(listening)
    .mockResolvedValueOnce({ data: success });
  const port = send(listen);
  await advance(0);
  expect(port.postMessage).toHaveBeenCalledExactlyOnceWith({
    subscribed: true,
  });
  await advance(14 * minute - 1);
  expect(client.execute).toHaveBeenCalledTimes(1);
  await advance(1);
  expect(client.execute.mock.calls[1][0]).toEqual({
    id: sdk.id,
    key: sdk.key,
    subscriptions: ["films"],
    requestId: expect.any(String),
  });
  expect(port.postMessage).toHaveBeenLastCalledWith({ changed: true });
  await advance(2 * minute);
  fireEvent.click(screen.getByText("Notify"));
  await advance(100);
  expect(client.execute.mock.calls[2][0]).toEqual(
    client.execute.mock.calls[0][0],
  );
  expect(port.postMessage.mock.calls).toEqual([
    [{ subscribed: true }],
    [{ changed: true }],
    [{ changed: true }],
  ]);
  const after = send(read);
  await advance(0);
  expect(after.postMessage).toHaveBeenCalledWith({ value: success.value });
  expect(view.container.querySelector("iframe")?.contentWindow).toBe(original);
  expect(frame.getAttribute("src")).toBe(url);
  expect(port.close).not.toHaveBeenCalled();
  view.unmount();
  await advance(20 * minute);
  expect(client.execute).toHaveBeenCalledTimes(4);
});

it("keeps the other listeners when a table or folder loses access and excludes closed ports on the next renewal", async () => {
  const { send } = timedPreview();
  client.execute
    .mockResolvedValueOnce(listening)
    .mockResolvedValueOnce({
      data: { kind: "subscribed", resource: { type: "folder", path: "clips" } },
    })
    .mockImplementationOnce(async () => renewed(["films"]))
    .mockImplementationOnce(async () => renewed());
  const films = send(listen);
  const clips = send({ op: "files.subscribe", resource: "clips" });
  await advance(14 * minute);
  expect(client.execute.mock.calls[2][0].subscriptions).toEqual([
    "films",
    "clips",
  ]);
  expect(films.postMessage).toHaveBeenLastCalledWith({ error: "DENIED" });
  expect(films.close).toHaveBeenCalledOnce();
  expect(clips.postMessage).toHaveBeenLastCalledWith({ changed: true });
  await advance(14 * minute);
  expect(client.execute.mock.calls[3][0].subscriptions).toEqual(["clips"]);
  expect(clips.postMessage).toHaveBeenCalledTimes(3);
  expect(clips.close).not.toHaveBeenCalled();
});

it("coalesces overdue wake and online events, queues an operation once and ignores an unsubscribe during renewal", async () => {
  const { send } = timedPreview();
  const deferred = Promise.withResolvers<ReturnType<typeof renewed>>();
  client.execute
    .mockResolvedValueOnce(listening)
    .mockReturnValueOnce(deferred.promise)
    .mockResolvedValueOnce({ data: success });
  const port = send(listen);
  await advance(0);
  vi.setSystemTime(Date.now() + 20 * minute);
  fireEvent(window, new Event("pageshow"));
  fireEvent(window, new Event("online"));
  fireEvent.focus(window);
  const change = send(write);
  await advance(0);
  expect(client.execute).toHaveBeenCalledTimes(2);
  act(() => port.onmessage?.());
  deferred.resolve(renewed());
  await advance(0);
  expect(port.postMessage).toHaveBeenCalledTimes(1);
  expect(port.close).toHaveBeenCalledOnce();
  expect(change.postMessage).toHaveBeenCalledExactlyOnceWith({
    value: success.value,
  });
  expect(client.execute).toHaveBeenCalledTimes(3);
  expect(client.execute.mock.calls[2][0].payload).toBe(JSON.stringify(write));
});

it("recovers from temporary renewal and notification failures without losing the subscription", async () => {
  const { send } = timedPreview();
  client.execute
    .mockResolvedValueOnce(listening)
    .mockRejectedValueOnce(new Error("network"))
    .mockResolvedValueOnce({ serverError: "INTERNAL_SERVER_ERROR" })
    .mockImplementationOnce(async () => renewed())
    .mockRejectedValueOnce(new Error("offline"))
    .mockImplementationOnce(async () => renewed());
  const port = send(listen);
  await advance(14 * minute + 5999);
  expect(port.postMessage).toHaveBeenCalledTimes(1);
  await advance(1);
  expect(port.postMessage).toHaveBeenLastCalledWith({ changed: true });
  fireEvent.click(screen.getByText("Notify"));
  await advance(2100);
  expect(port.postMessage).toHaveBeenCalledTimes(3);
  expect(client.execute.mock.calls[5][0].subscriptions).toEqual(["films"]);
  expect(port.close).not.toHaveBeenCalled();
});

it("stops a denied session, closes subscriptions once and does not retry the queued write", async () => {
  const { send } = timedPreview();
  client.execute.mockResolvedValueOnce(listening).mockResolvedValueOnce({
    data: { kind: "error", error: "SESSION_EXPIRED" },
  });
  const port = send(listen);
  await advance(0);
  vi.setSystemTime(Date.now() + 18 * minute);
  const change = send(write);
  await advance(0);
  expect(change.postMessage).toHaveBeenCalledExactlyOnceWith({
    error: "SESSION_EXPIRED",
  });
  expect(port.postMessage).toHaveBeenLastCalledWith({
    error: "SESSION_EXPIRED",
  });
  expect(port.close).toHaveBeenCalledOnce();
  await advance(20 * minute);
  fireEvent(window, new Event("online"));
  expect(send(read).postMessage).toHaveBeenCalledWith({
    error: "SESSION_EXPIRED",
  });
  expect(client.execute).toHaveBeenCalledTimes(2);
});
