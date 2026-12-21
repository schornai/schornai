"use client";

import { useEffect, useEffectEvent } from "react";
import { RealtimeRoom } from "@/lib/RealtimeRoom";
import type { SdkResource } from "./manifest";
import type { StorageObjectLog } from "@schornio/aibox-realtime/documents/storage/_types";
import type { YArrayEvent } from "yjs";
import { getDatabaseDocumentName } from "@schornio/aibox-package-database/database/_realtime";
import { getDatabaseUpdates } from "@schornio/aibox-realtime/documents/database/_schema";
import { getStorageDocumentName } from "@schornio/aibox-realtime/documents/storage/_utils";
import { getStorageLog } from "@schornio/aibox-realtime/documents/storage/getStorageLog";
import { resolvePath } from "@schornio/aibox-package-utils/resolvePath";
import { useHocuspocusProvider } from "@hocuspocus/provider-react";
import { useRealtimeMap } from "@/lib/useRealtimeMap";
import { useRealtimeRoomConnected } from "@/lib/useRealtimeRoomConnected";

export type SdkSubscription = {
  id: string;
  resource: Exclude<SdkResource, { type: "user" }>;
  notify: () => void;
};

function TableChanges({ notify }: { notify: () => void }) {
  const provider = useHocuspocusProvider();
  const connected = useRealtimeRoomConnected();
  const revision = useRealtimeMap(getDatabaseUpdates(provider.document)).get(
    "revision",
  );
  const invalidate = useEffectEvent(notify);
  useEffect(() => {
    if (connected) invalidate();
  }, [connected, revision]);
  return null;
}

function FolderChanges({ notify, path }: { notify: () => void; path: string }) {
  const log = getStorageLog(useHocuspocusProvider().document);
  const connected = useRealtimeRoomConnected();
  const invalidate = useEffectEvent(notify);
  useEffect(() => {
    if (!connected) return;
    function relevant(entry: StorageObjectLog) {
      if (
        entry?.state === "uploading" ||
        typeof entry?.target?.path !== "string"
      )
        return false;
      const target = resolvePath(entry.target.path);
      return !path || target === path || target.startsWith(path + "/");
    }

    // addStorageLog replaces earlier entries in place as processing finishes.
    // Inspect inserts anywhere in the transaction, including these replacements.
    function changed(event: YArrayEvent<StorageObjectLog>) {
      if (
        event.changes.delta.some(
          ({ insert }) => Array.isArray(insert) && insert.some(relevant),
        )
      )
        invalidate();
    }
    log.observe(changed);
    invalidate();
    return () => log.unobserve(changed);
  }, [connected, log, path]);
  return null;
}

export function Subscriptions({
  subscriptions,
}: {
  subscriptions: SdkSubscription[];
}) {
  const rooms = Map.groupBy(subscriptions, ({ resource }) =>
    resource.type === "table"
      ? getDatabaseDocumentName(resource.databaseId)
      : getStorageDocumentName({
          documentRepositoryId: resource.documentRepositoryId,
          type: "documentRepository",
          workspaceId: resource.workspaceId,
        }),
  );
  return Array.from(rooms, ([name, listeners]) => (
    <RealtimeRoom key={name} name={name}>
      {listeners.map(({ id, notify, resource }) =>
        resource.type === "table" ? (
          <TableChanges key={id} notify={notify} />
        ) : (
          <FolderChanges key={id} notify={notify} path={resource.path} />
        ),
      )}
    </RealtimeRoom>
  ));
}
