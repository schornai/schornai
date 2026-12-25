"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { editor } from "monaco-editor/editor/editor.api.js";
import type { fileEditor } from "@/lib/fileEditor";
import { useT } from "next-i18next/client";
import { useTheme } from "next-themes";

function lineCount(start: number, end: number) {
  return end === 0 ? 0 : end - start + 1;
}

export function useVersionDiffEditor(
  languagePath: string,
  before: string,
  after: string,
  inline: boolean,
) {
  const { t } = useT("common", { keyPrefix: "_components.StorageVersionDiff" });
  const { forcedTheme, resolvedTheme } = useTheme();
  const dark = (forcedTheme ?? resolvedTheme) === "dark";
  const element = useRef<HTMLDivElement>(null);
  const instance = useRef<editor.IStandaloneDiffEditor | null>(null);
  const setTheme = useRef<((dark: boolean) => void) | null>(null);
  const [stats, setStats] = useState<{
    added: number;
    removed: number;
    changes: number;
  }>();
  const [failed, setFailed] = useState(false);
  const identical = before === after;
  const mount = useEffectEvent(
    ({ editor, language, theme }: Awaited<ReturnType<typeof fileEditor>>) => {
      setTheme.current = (isDark) => editor.setTheme(theme(isDark));
      setTheme.current(dark);
      const diff = editor.createDiffEditor(element.current!, {
        automaticLayout: true,
        diffAlgorithm: "advanced",
        diffWordWrap: "on",
        fontSize: 14,
        hideCursorInOverviewRuler: true,
        hideUnchangedRegions: {
          contextLineCount: 3,
          enabled: true,
          minimumLineCount: 6,
        },
        ignoreTrimWhitespace: false,
        lineHeight: 22,
        lineNumbersMinChars: 3,
        minimap: { enabled: false },
        modifiedAriaLabel: t("labelAfter"),
        originalAriaLabel: t("labelBefore"),
        originalEditable: false,
        padding: { bottom: 12, top: 12 },
        readOnly: true,
        renderGutterMenu: false,
        renderIndicators: true,
        renderLineHighlight: "none",
        renderMarginRevertIcon: false,
        renderSideBySide: !inline,
        renderSideBySideInlineBreakpoint: 800,
        scrollBeyondLastLine: false,
        useInlineViewWhenSpaceIsLimited: true,
      });
      instance.current = diff;
      diff.onDidUpdateDiff(() => {
        const changes = diff.getLineChanges();
        if (!changes) return;
        let added = 0,
          removed = 0;
        for (const change of changes) {
          added += lineCount(
            change.modifiedStartLineNumber,
            change.modifiedEndLineNumber,
          );
          removed += lineCount(
            change.originalStartLineNumber,
            change.originalEndLineNumber,
          );
        }
        // Monaco models an empty document as a single blank line.
        setStats({
          added: after ? added : 0,
          changes: changes.length,
          removed: before ? removed : 0,
        });
      });
      const original = editor.createModel(before, language);
      // Inline diffs can paint deleted lines before the hidden original
      // editor tokenizes them. Prime the first screen of small sources
      // before mounting the diff. Larger files keep background tokenization.
      if (before.length <= 16_384)
        editor.colorizeModelLine(
          original,
          Math.min(80, original.getLineCount()),
        );
      diff.setModel({
        modified: editor.createModel(after, language),
        original,
      });
    },
  );
  useEffect(() => {
    if (identical) return;
    let active = true;
    void import("@/lib/fileEditor")
      .then(({ fileEditor }) => fileEditor(languagePath))
      .then((config) => {
        if (active) mount(config);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      const diff = instance.current;
      const models = diff?.getModel();
      diff?.dispose();
      models?.original.dispose();
      models?.modified.dispose();
      instance.current = null;
      setTheme.current = null;
    };
  }, [identical, languagePath, before, after]);
  useEffect(() => {
    setTheme.current?.(dark);
  }, [dark]);
  useEffect(() => {
    instance.current?.updateOptions({ renderSideBySide: !inline });
  }, [inline]);

  const jump = (direction: "previous" | "next") =>
    instance.current?.goToDiff(direction);
  return { element, failed, identical, jump, stats };
}
