"use client";

import type {
  CellValue,
  DatabaseColumn,
} from "@schornio/aibox-package-database/database/_types";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { lockRow } from "../_actions/lockRow";
import { releaseRow } from "../_actions/releaseRow";
import { useAction } from "next-safe-action/hooks";

export type CellEdit = {
  rowId: string;
  column: DatabaseColumn;
  lockToken: string;
  value: CellValue;
  timeValue?: CellValue;
  focusTime?: boolean;
  recovery?: "waiting" | "checking" | "failed";
  conflict?: { value: CellValue; timeValue?: CellValue };
};

/** Lives outside the hidden Activity. A refresh triggered by our own new
 * lock must neither start another request nor release the acquired lock. */
export function useCellLease(
  target: { databaseId: string; tableId: string },
  userId: string,
  columnChanged: (original: DatabaseColumn) => boolean,
  suspended?: "interrupted" | "refresh",
) {
  const [edit, setEdit] = useState<CellEdit>();
  const { executeAsync: resume } = useAction(lockRow);
  const release = useAction(releaseRow);
  // A save consumes its lease. A replacement retires the expired token.
  // Every other exit must release the current token exactly once.
  const retired = useRef<string>(undefined);
  const releaseLease = useEffectEvent((rowId: string, lockToken: string) =>
    release.execute({ ...target, lockToken, rowId }),
  );
  const rowId = edit?.rowId;
  const token = edit?.lockToken;
  useEffect(() => {
    if (!rowId || !token) return;
    return () => {
      if (token !== retired.current) releaseLease(rowId, token);
    };
  }, [rowId, token]);

  // An ordinary visible-data refresh only pauses the editor. A connection
  // gap invalidates its lease until a new authorized snapshot is available.
  if (edit && suspended === "interrupted" && edit.recovery !== "waiting")
    setEdit({ ...edit, recovery: "waiting" });
  if (!suspended && edit?.recovery === "waiting")
    setEdit({ ...edit, recovery: "checking" });

  const request =
    edit?.recovery === "checking" && !columnChanged(edit.column)
      ? edit
      : undefined;
  const { databaseId, tableId } = target;
  useEffect(() => {
    if (!request) return;
    let active = true;
    const { column, lockToken, rowId } = request;
    void resume({
      columnId: column.id,
      databaseId,
      lockToken,
      resumeAs: userId,
      rowId,
      tableId,
      timeColumnId: column.timeColumnId,
    })
      .catch(() => undefined)
      .then((result) => {
        const lease = result?.data;
        if (!active) {
          // The editor was closed, revoked or paused again during the request.
          if (lease && lease.lockToken !== lockToken)
            releaseLease(rowId, lease.lockToken);
          return;
        }
        if (!lease) {
          setEdit({ ...request, recovery: "failed" });
          return;
        }
        const replaced = lease.lockToken !== lockToken;
        if (replaced) retired.current = lockToken;
        // Compare the values read under the lock, including the paired time.
        // An inaccessible link can also be projected as an empty cell.
        const changed =
          JSON.stringify(request.value) !== JSON.stringify(lease.value) ||
          request.timeValue !== lease.timeValue ||
          ((replaced || request.conflict) &&
            column.type === "link" &&
            lease.value === null);
        setEdit({
          ...request,
          conflict: changed
            ? { timeValue: lease.timeValue, value: lease.value }
            : undefined,
          lockToken: lease.lockToken,
          recovery: undefined,
        });
      });
    return () => {
      active = false;
    };
  }, [databaseId, request, resume, tableId, userId]);

  function close(saved: boolean) {
    if (saved) retired.current = token;
    setEdit(undefined);
  }
  function retry() {
    if (edit && !suspended) setEdit({ ...edit, recovery: "checking" });
  }
  return { close, edit, open: setEdit, release, retry };
}
