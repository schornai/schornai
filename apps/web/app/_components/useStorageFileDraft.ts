"use client";
import type { Storage } from "@schornio/aibox-package-database/storage/_types";
import { storageUpdateFileText } from "../_actions/storageUpdateFileText";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";

// Preserve the original across tab switches, refreshes and failed saves. The
// server compares it with the original under a file lock before writing.
export function useStorageFileDraft(
  storage: Storage,
  path: string,
  source: string | undefined,
) {
  const [draft, setDraft] = useState<{
    text: string;
    base: string;
    savedOver?: string;
  }>();
  const { execute, isPending, reset, hasErrored, result } = useAction(
    storageUpdateFileText,
    {
      onSuccess: ({ data, input }) => {
        if (data.status === "saved")
          setDraft({
            base: input.text,
            savedOver: input.expectedText,
            text: input.text,
          });
      },
    },
  );
  const base = draft?.base ?? source;
  const text = draft?.text ?? source;
  const dirty = text !== base;
  // Bridge the interval between a successful action and its revalidated
  // server props. A clean draft must never mask subsequent external edits.
  if (draft && !dirty && draft.savedOver !== source) setDraft(undefined);
  const error = hasErrored
    ? "errorSave"
    : result.data?.status === "conflict"
      ? "errorConflict"
      : result.data?.status === "recoveryRequired"
        ? "errorRecovery"
        : result.data?.status === "saved" && !result.data.indexQueued
          ? "errorIndex"
          : undefined;

  function change(value: string) {
    if (isPending || base === undefined) return;
    if (error || result.data) reset();
    setDraft({ base, savedOver: draft?.savedOver, text: value });
  }
  function save() {
    if (
      !isPending &&
      base !== undefined &&
      text !== undefined &&
      (dirty || error === "errorIndex")
    )
      execute({ expectedText: base, path, storage, text });
  }
  function discard() {
    if (isPending) return;
    setDraft(undefined);
    reset();
  }
  return { change, dirty, discard, error, isPending, save, text };
}
