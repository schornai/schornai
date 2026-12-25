import { EventEmitter } from "node:events";
import type { ReactNode } from "react";
import { act } from "@testing-library/react";
import { vi } from "vitest";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { HocuspocusRoomContext } from "@hocuspocus/provider-react";
import { parseDatabaseDocumentName } from "@schornio/aibox-package-database/database/_realtime";

export const initialRevision = "a".repeat(64) + "." + "b".repeat(64);
export const changedRevision = "a".repeat(64) + "." + "c".repeat(64);
export const newAccess = "d".repeat(64) + "." + "b".repeat(64);

function provider(name: string) {
  return Object.assign(new EventEmitter(), {
    isSynced: true,
    sendStateless: vi.fn(),
    target: parseDatabaseDocumentName(name)!,
    receive(payload: string) {
      act(() => {
        this.emit("stateless", { payload });
      });
    },
  });
}
export const rooms = new Map<string, ReturnType<typeof provider>>();
export const latestRoom = () => [...rooms.values()].at(-1)!;
export function TestRevisionRoom({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  if (!rooms.has(name)) rooms.set(name, provider(name));
  return (
    <HocuspocusRoomContext.Provider
      value={{ provider: rooms.get(name) as unknown as HocuspocusProvider }}
    >
      {children}
    </HocuspocusRoomContext.Provider>
  );
}
