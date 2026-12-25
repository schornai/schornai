// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DatabaseRevisionRoom } from "../../apps/web/lib/DatabaseRevisionRoom";
import {
  changedRevision,
  initialRevision,
  latestRoom,
  rooms,
} from "./database-revision-room";

vi.mock("@/lib/RealtimeRoom", async () => ({
  RealtimeRoom: (await import("./database-revision-room")).TestRevisionRoom,
}));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  rooms.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function open() {
  const onRevision = vi.fn();
  const onDenied = vi.fn();
  const databaseId = crypto.randomUUID();
  const tableId = crypto.randomUUID();
  const view = render(
    <DatabaseRevisionRoom
      databaseId={databaseId}
      tableId={tableId}
      onRevision={onRevision}
      onDenied={onDenied}
    />,
  );
  return {
    ...view,
    onDenied,
    onRevision,
    room: latestRoom(),
    databaseId,
    tableId,
  };
}

function advance(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

it("replaces a room that never synced and ignores stale replies", () => {
  const set = rooms.set.bind(rooms);
  vi.spyOn(rooms, "set").mockImplementationOnce((name, room) => {
    room.isSynced = false;
    return set(name, room);
  });
  const { room, onRevision, databaseId, tableId } = open();
  expect(room.sendStateless).not.toHaveBeenCalled();
  advance(15_000);
  const replacement = latestRoom();
  expect(replacement.target).toMatchObject({ databaseId, tableId });
  expect(replacement.target.subscriptionId).not.toBe(
    room.target.subscriptionId,
  );
  expect(replacement.sendStateless).toHaveBeenCalledExactlyOnceWith(
    "subscribe",
  );
  room.receive(initialRevision);
  expect(onRevision).toHaveBeenLastCalledWith(null);
  replacement.receive(changedRevision);
  expect(onRevision).toHaveBeenLastCalledWith(changedRevision);
  advance(120_000);
  expect(rooms.size).toBe(2);
  expect(replacement.sendStateless).toHaveBeenCalledOnce();
});

it("accepts a slow first response on the active subscription and stops retrying", () => {
  const { room, onRevision } = open();
  advance(11_000);
  room.receive(initialRevision);
  expect(onRevision).toHaveBeenLastCalledWith(initialRevision);
  advance(120_000);
  expect(room.sendStateless).toHaveBeenCalledOnce();
  expect(rooms.size).toBe(1);
});

it("backs off on missing acknowledgements, then keeps the last room listening", () => {
  const { room, onRevision } = open();
  act(() => {
    vi.advanceTimersByTime(15_000);
    // The timer already retired this room, but React has not yet detached
    // its listeners. The old response must not authorize the new room.
    room.emit("stateless", { payload: initialRevision });
  });
  expect(onRevision).not.toHaveBeenCalledWith(initialRevision);
  const second = latestRoom();
  expect(rooms.size).toBe(2);
  advance(29_999);
  expect(rooms.size).toBe(2);
  advance(1);
  advance(120_000);
  expect(rooms.size).toBe(3);
  room.receive(initialRevision);
  second.receive(initialRevision);
  expect(onRevision).toHaveBeenLastCalledWith(null);
  latestRoom().receive(changedRevision);
  expect(onRevision).toHaveBeenLastCalledWith(changedRevision);
});

it("gives a normal reconnect priority and replaces a room that stays closed", () => {
  const { room, onRevision } = open();
  room.receive(initialRevision);
  act(() => {
    room.emit("close");
  });
  room.receive(initialRevision);
  expect(onRevision).toHaveBeenLastCalledWith(null);
  advance(14_000);
  act(() => {
    room.emit("synced", { state: true });
    room.emit("synced", { state: true });
  });
  advance(2_000);
  room.receive(changedRevision);
  advance(60_000);
  expect(rooms.size).toBe(1);
  expect(room.sendStateless).toHaveBeenCalledTimes(2);
  act(() => {
    room.emit("close");
  });
  advance(15_000);
  expect(rooms.size).toBe(2);
  expect(onRevision).toHaveBeenLastCalledWith(null);
  latestRoom().receive(changedRevision);
  expect(onRevision).toHaveBeenLastCalledWith(changedRevision);
});

it("allows temporary failures to recover in place and never retries a confirmed denial", () => {
  const { room, onRevision, onDenied } = open();
  room.receive("unavailable");
  advance(60_000);
  expect(onRevision).toHaveBeenLastCalledWith(null);
  expect(onDenied).not.toHaveBeenCalled();
  room.receive(initialRevision);
  expect(onRevision).toHaveBeenLastCalledWith(initialRevision);
  room.receive("denied");
  act(() => {
    room.emit("close");
  });
  advance(60_000);
  expect(onDenied).toHaveBeenCalledOnce();
  expect(onRevision).toHaveBeenLastCalledWith(null);
  expect(rooms.size).toBe(1);
});

it("cancels retries while paused and on unmount", () => {
  const { room, unmount } = open();
  fireEvent(window, new Event("pagehide"));
  advance(60_000);
  expect(rooms.size).toBe(1);
  expect(room.listenerCount("stateless")).toBe(0);
  fireEvent(window, new Event("pageshow"));
  expect(rooms.size).toBe(2);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
