"use client";

import { useSyncExternalStore } from "react";

const storageKey = "vibe-gallery:preferences";

const defaults = {
  saved: [] as string[],
  showSamples: true,
  list: false,
};
let memory: string | null = null;

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(storageKey, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(storageKey, notify);
  };
}

function snapshot() {
  try {
    return memory ?? localStorage.getItem(storageKey);
  } catch {
    return memory;
  }
}

function parsePreferences(raw: string | null): typeof defaults {
  if (!raw) return defaults;
  try {
    const data = JSON.parse(raw);
    return {
      saved: Array.isArray(data.saved) ? data.saved : [],
      showSamples: data.showSamples !== false,
      list: data.list === true,
    };
  } catch {
    return defaults;
  }
}

export function usePreferences() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const preferences = parsePreferences(raw);
  function update(changes: Partial<typeof defaults>) {
    const next = JSON.stringify({ ...preferences, ...changes });
    try {
      localStorage.setItem(storageKey, next);
      memory = null;
    } catch {
      memory = next;
    }
    window.dispatchEvent(new Event(storageKey));
  }
  return { ...preferences, update };
}
