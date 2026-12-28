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

// Saved works and comparison links can still contain earlier site IDs.
const formerIds = new Map([
  ["/sites/in-motion/", "/sites/between-worlds/"],
  ["/sites/prism/", "/sites/badass/"],
  ["/sites/crema/", "/sites/tavola/"],
  ["sample:Noma", "/sites/noma/"],
  ["sample:Yuki Mori", "/sites/yuki-mori/"],
  ["sample:Poppiq", "/sites/poppiq/"],
  ["sample:Mae Lee", "/sites/mae-lee/"],
  ["sample:Kado", "/sites/kado/"],
  ["sample:Little Planet", "/sites/little-planet/"],
  ["sample:Crema", "/sites/tavola/"],
]);

export function currentSiteId(id: string) {
  return formerIds.get(id) ?? id;
}

function parsePreferences(raw: string | null): typeof defaults {
  if (!raw) return defaults;
  try {
    const data = JSON.parse(raw);
    return {
      saved: Array.isArray(data.saved)
        ? [...new Set<string>(data.saved.map(currentSiteId))]
        : [],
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
  function bookmark(id: string, pressed: boolean) {
    const next = new Set(preferences.saved);
    if (pressed) next.add(id);
    else next.delete(id);
    update({ saved: [...next] });
  }

  return { ...preferences, update, bookmark };
}
