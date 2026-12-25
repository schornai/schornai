"use client";

import { useSyncExternalStore } from "react";

export const FILE_READING_WIDTH_KEY = "schornai.file.reading-width";
export const VERSION_DIFF_LAYOUT_KEY = "schornai.file.version-diff-layout";

const preferences = {
  inlineDiff: createPreference(VERSION_DIFF_LAYOUT_KEY, "inline", "split"),
  readingWidth: createPreference(FILE_READING_WIDTH_KEY, "reading", "full"),
};

function createPreference(key: string, enabled: string, disabled: string) {
  let sessionValue: boolean | undefined;

  function read() {
    if (sessionValue !== undefined) return sessionValue;
    try {
      return window.localStorage.getItem(key) === enabled;
    } catch {
      return false;
    }
  }

  function subscribe(notify: () => void) {
    // The browser only sends storage events to other tabs.
    window.addEventListener("storage", notify);
    window.addEventListener(key, notify);
    return () => {
      window.removeEventListener("storage", notify);
      window.removeEventListener(key, notify);
    };
  }

  function set(value: boolean) {
    try {
      window.localStorage.setItem(key, value ? enabled : disabled);
      sessionValue = undefined;
    } catch {
      // Keep switching usable if the browser blocks persistent storage.
      sessionValue = value;
    }
    window.dispatchEvent(new Event(key));
  }

  return { read, set, subscribe };
}

export function useFileViewPreference(name: keyof typeof preferences) {
  const { read, set, subscribe } = preferences[name];
  const value = useSyncExternalStore(subscribe, read, () => false);
  return [value, set] as const;
}
