"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Textarea } from "@schornio/aibox-package-ui/components/textarea";
import type { editor } from "monaco-editor/editor/editor.api.js";
import type { fileEditor } from "@/lib/fileEditor";
import { useT } from "next-i18next/client";
import { useTheme } from "next-themes";

export function StorageFileEditor({
  path,
  value,
  readOnly,
  onChange,
  onSave,
}: {
  path: string;
  value: string;
  readOnly: boolean;
  onChange: (text: string) => void;
  onSave: () => void;
}) {
  const { t } = useT("common", { keyPrefix: "_components.StorageFileEditor" });
  const { forcedTheme, resolvedTheme } = useTheme();
  const dark = (forcedTheme ?? resolvedTheme) === "dark";
  const element = useRef<HTMLDivElement>(null);
  const instance = useRef<editor.IStandaloneCodeEditor | null>(null);
  const setTheme = useRef<((dark: boolean) => void) | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const update = useEffectEvent((text: string) => {
    if (text !== value && !readOnly) onChange(text);
  });
  const save = useEffectEvent(() => onSave());
  const mount = useEffectEvent(
    ({
      editor,
      language,
      saveKey,
      theme,
    }: Awaited<ReturnType<typeof fileEditor>>) => {
      const current = editor.create(element.current!, {
        ariaLabel: t("labelContent"),
        automaticLayout: true,
        fixedOverflowWidgets: true,
        fontSize: 14,
        language,
        lineHeight: 22,
        lineNumbersMinChars: 3,
        minimap: { enabled: false },
        padding: { bottom: 10, top: 10 },
        readOnly,
        scrollBeyondLastLine: false,
        tabSize: 2,
        theme: theme(dark),
        value,
        wordWrap: "on",
      });
      instance.current = current;
      setTheme.current = (isDark) => editor.setTheme(theme(isDark));
      current.onDidChangeModelContent(() => update(current.getValue()));
      current.addCommand(saveKey, () => save());
    },
  );
  useEffect(() => {
    let active = true;
    void import("@/lib/fileEditor")
      .then(({ fileEditor }) => fileEditor(path))
      .then((config) => {
        if (active) mount(config);
      })
      .catch(() => {
        if (active) setUnavailable(true);
      });
    return () => {
      active = false;
      instance.current?.dispose();
      instance.current = null;
      setTheme.current = null;
    };
  }, [path]);
  useEffect(() => {
    const current = instance.current;
    if (current && current.getValue() !== value) current.setValue(value);
  }, [value]);
  useEffect(() => {
    instance.current?.updateOptions({ readOnly });
  }, [readOnly]);
  useEffect(() => {
    setTheme.current?.(dark);
  }, [dark]);
  if (unavailable)
    return (
      <div className="flex h-full flex-col gap-2">
        <p role="alert" className="px-3 text-sm">
          {t("errorLoad")}
        </p>
        <Textarea
          className="min-h-0 flex-1 resize-none font-mono"
          aria-label={t("labelContent")}
          value={value}
          readOnly={readOnly}
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    );
  return (
    <div ref={element} className="h-full min-h-0 w-full overflow-hidden" />
  );
}
