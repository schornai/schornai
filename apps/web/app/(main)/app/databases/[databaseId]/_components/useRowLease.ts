"use client";

import type {
  CellValue,
  DatabaseColumn,
  DatabaseRow,
} from "@schornio/aibox-package-database/database/_types";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { lockRow } from "../_actions/lockRow";
import { releaseRow } from "../_actions/releaseRow";
import { useAction } from "next-safe-action/hooks";

type Lease = {
  rowId: string;
  lockToken: string;
  recovery?: "waiting" | "checking" | "failed";
};

export type RowEdit = Lease & {
  columns: DatabaseColumn[];
  values: DatabaseRow["values"];
  conflict?: boolean;
};

export type CellEdit = Lease & {
  column: DatabaseColumn;
  value: CellValue;
  timeValue?: CellValue;
  focusTime?: boolean;
  conflict?: { value: CellValue; timeValue?: CellValue };
};

/** Lives outside the hidden Activity. A refresh triggered by our own new
 * lock must neither start another request nor release the acquired lock. */
export function useRowLease<T extends CellEdit | RowEdit>(
  target: { databaseId: string; tableId: string },
  userId: string,
  schemaChanged: (edit: T) => boolean,
  suspended?: "interrupted" | "refresh",
) {
  const [edit, setEdit] = useState<T>();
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
    edit?.recovery === "checking" && !schemaChanged(edit) ? edit : undefined;
  const { databaseId, tableId } = target;
  useEffect(() => {
    if (!request) return;
    let active = true;
    const { lockToken, rowId } = request;
    const column = "column" in request ? request.column : undefined;
    void resume({
      columnId: column?.id,
      databaseId,
      lockToken,
      resumeAs: userId,
      rowId,
      tableId,
      timeColumnId: column?.timeColumnId,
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
        if ("columns" in request) {
          const values = "values" in lease && lease.values;
          const changed =
            !values ||
            request.columns.some(
              ({ id, type }) =>
                JSON.stringify(request.values[id] ?? null) !==
                  JSON.stringify(values[id] ?? null) ||
                ((replaced || request.conflict) &&
                  type === "link" &&
                  values[id] == null),
            );
          setEdit({
            ...request,
            conflict: changed,
            lockToken: lease.lockToken,
            recovery: undefined,
          });
          return;
        }
        if (!("value" in lease)) {
          setEdit({
            ...request,
            lockToken: lease.lockToken,
            recovery: "failed",
          });
          return;
        }
        // Compare the values read under the lock, including the paired time.
        // An inaccessible link can also be projected as an empty cell.
        const changed =
          JSON.stringify(request.value) !== JSON.stringify(lease.value) ||
          request.timeValue !== lease.timeValue ||
          ((replaced || request.conflict) &&
            request.column.type === "link" &&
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

export function useLeaseRenewal(
  lease:
    | {
        databaseId: string;
        tableId: string;
        rowId: string;
        lockToken: string;
        columnId?: string;
      }
    | undefined,
  recovery: Lease["recovery"],
  saving: boolean,
  columnChanged?: boolean,
) {
  const renew = useAction(lockRow);
  const heartbeat = useEffectEvent(() => {
    if (
      lease &&
      !columnChanged &&
      !recovery &&
      !renew.isPending &&
      !saving &&
      !renew.hasErrored
    )
      renew.execute(lease);
  });
  const resetRenewal = renew.reset;
  const active = !!lease;
  useEffect(() => {
    if (recovery || !active) {
      resetRenewal();
      return;
    }
    const timer = setInterval(heartbeat, 20000);
    return () => clearInterval(timer);
  }, [active, recovery, resetRenewal]);
  return recovery === "failed" || renew.hasErrored;
}
