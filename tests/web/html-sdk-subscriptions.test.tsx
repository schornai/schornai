// @vitest-environment jsdom
import "./client-setup";
import { EventEmitter } from "node:events";
import { Doc } from "yjs";
import type { ReactNode } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { HocuspocusRoomContext } from "@hocuspocus/provider-react";
import { getDatabaseUpdates } from "@schornio/aibox-realtime/documents/database/_schema";
import { addStorageLog } from "@schornio/aibox-realtime/documents/storage/addStorageLog";
import {
  Subscriptions,
  type SdkSubscription,
} from "../../apps/web/lib/htmlSdk/Subscriptions";

const rooms = new Map<string, ReturnType<typeof provider>>();
function provider(isSynced = true) {
  return Object.assign(new EventEmitter(), { document: new Doc(), isSynced });
}
const room = vi.fn(
  ({ name, children }: { name: string; children: ReactNode }) => {
    const provider = rooms.get(name) as unknown as HocuspocusProvider;
    return (
      <HocuspocusRoomContext.Provider value={{ provider }}>
        {children}
      </HocuspocusRoomContext.Provider>
    );
  },
);
vi.mock("@/lib/RealtimeRoom", () => ({
  RealtimeRoom: (props: Parameters<typeof room>[0]) => room(props),
}));
afterEach(() => {
  cleanup();
  for (const { document } of rooms.values()) document.destroy();
  rooms.clear();
  room.mockClear();
});

it("shares the database room, catches up on each sync, and sends only invalidations", () => {
  const databaseId = crypto.randomUUID();
  const p = provider(false);
  rooms.set("workspace_database___" + databaseId, p);
  const revision = getDatabaseUpdates(p.document);
  const table = () =>
    ({
      id: crypto.randomUUID(),
      resource: {
        type: "table",
        access: "read",
        databaseId,
        tableId: crypto.randomUUID(),
      },
      notify: vi.fn(),
    }) satisfies SdkSubscription;
  const one = table();
  const two = table();
  const view = render(<Subscriptions subscriptions={[one, two]} />);
  expect(room).toHaveBeenCalledTimes(1);
  act(() => {
    revision.set("revision", "first");
  });
  expect(one.notify).not.toHaveBeenCalled();
  act(() => {
    p.emit("synced", { state: true });
  });
  act(() => {
    revision.set("unrelated", "ignored");
  });
  act(() => {
    revision.set("revision", "next");
  });
  expect(one.notify.mock.calls).toEqual([[], []]);
  expect(two.notify.mock.calls).toEqual([[], []]);
  act(() => {
    p.emit("close");
  });
  act(() => {
    revision.set("revision", "offline");
  });
  expect(one.notify).toHaveBeenCalledTimes(2);
  act(() => {
    p.emit("synced", { state: true });
  });
  expect(one.notify).toHaveBeenCalledTimes(3);
  view.rerender(<Subscriptions subscriptions={[two]} />);
  act(() => {
    revision.set("revision", "last");
  });
  expect(one.notify).toHaveBeenCalledTimes(3);
  expect(two.notify).toHaveBeenCalledTimes(4);
});

it("matches only the granted folder or descendants, including in-place processing updates", () => {
  const p = provider();
  rooms.set("storage___repo_ws_repository", p);
  const folder = (path: string) =>
    ({
      id: crypto.randomUUID(),
      resource: {
        type: "folder",
        access: "ask",
        workspaceId: "ws",
        documentRepositoryId: "repository",
        path,
      },
      notify: vi.fn(),
    }) satisfies SdkSubscription;
  const docs = folder("docs");
  const media = folder("media");
  const view = render(<Subscriptions subscriptions={[docs, media]} />);
  expect(room).toHaveBeenCalledTimes(1);
  const log = (
    path: string,
    state: "created" | "removed" | "processing" | "uploading",
  ) => {
    act(() =>
      addStorageLog(p.document, {
        state,
        sessionId: "same",
        progress: 0.3,
        target: { name: path.split("/").at(-1)!, path, folder: true },
      }),
    );
  };
  log("docs-extra/a", "created");
  log("docs/../other", "created");
  log("docs/sub/file", "uploading");
  expect(docs.notify.mock.calls).toEqual([[]]);
  log("docs/sub/file", "processing");
  log("media/file", "created");
  log("docs/sub/file", "created");
  log("docs", "removed");
  expect(docs.notify.mock.calls).toEqual([[], [], [], []]);
  expect(media.notify.mock.calls).toEqual([[], []]);
  act(() => {
    p.emit("authenticationFailed");
  });
  log("docs/hidden", "created");
  expect(docs.notify).toHaveBeenCalledTimes(4);
  act(() => {
    p.emit("synced", { state: true });
  });
  expect(docs.notify).toHaveBeenCalledTimes(5);
  const root = folder("");
  view.rerender(<Subscriptions subscriptions={[root]} />);
  log("docs/other", "created");
  expect(root.notify.mock.calls).toEqual([[], []]);
  expect(docs.notify).toHaveBeenCalledTimes(5);
  view.unmount();
  log("more", "created");
  expect(root.notify).toHaveBeenCalledTimes(2);
  expect(p.listenerCount("synced")).toBe(0);
});
