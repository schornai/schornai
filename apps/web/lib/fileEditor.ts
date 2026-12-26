// Loaded on demand for source and diff views. Keep the editor, worker, TextMate
// grammars and themes local so the source never goes to an external service.
import "monaco-editor/editor/contrib/clipboard/browser/clipboard.js";
import "monaco-editor/editor/contrib/comment/browser/comment.js";
import "monaco-editor/editor/contrib/find/browser/findController.js";
import "monaco-editor/features/codicon/register.js";
import "monaco-editor/features/multicursor/register.js";
import * as monaco from "monaco-editor/editor/editor.api.js";
import { bundledLanguages, createHighlighter } from "shiki";
import { shikiToMonaco } from "@shikijs/monaco";

globalThis.MonacoEnvironment = {
  getWorker: () =>
    new Worker(new URL("./fileEditor.worker.ts", import.meta.url), {
      type: "module",
    }),
};

const highlighter = createHighlighter({
  langs: [],
  themes: ["one-light", "one-dark-pro"],
});
const aliases = new Map([
  ["htm", "html"],
  ["xhtml", "html"],
  ["mjs", "js"],
  ["cjs", "js"],
  ["cts", "ts"],
  ["mts", "ts"],
  ["svg", "xml"],
]);

// The Shiki adapter wraps editor.create/setTheme. Rebind the original API
// when loading more languages so successive files don't nest those wrappers.
let editor: typeof monaco.editor | undefined;
const registered = new Set<string>();
export async function fileEditor(path: string) {
  if (document.documentElement.lang.split("-")[0] === "de")
    await import("monaco-editor/nls/lang/de.js");
  const extension = path.split(".").at(-1)?.toLowerCase() ?? "";
  const language = aliases.get(extension) ?? extension;
  const shiki = await highlighter;
  if (Object.hasOwn(bundledLanguages, language) && !registered.has(language)) {
    await shiki.loadLanguage(
      bundledLanguages[language as keyof typeof bundledLanguages],
    );
    if (!registered.has(language)) {
      monaco.languages.register({ id: language });
      registered.add(language);
    }
    editor = undefined;
  }
  // Install the same themes even when a plain text file is opened first.
  if (!editor) {
    editor = { ...monaco.editor };
    shikiToMonaco(shiki, { ...monaco, editor });
  }
  return {
    editor,
    language: registered.has(language) ? language : "plaintext",
    saveKey: monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
    theme: (dark: boolean) => (dark ? "one-dark-pro" : "one-light"),
  };
}
