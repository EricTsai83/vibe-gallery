"use client";

import { createContext, useContext, useRef, useState } from "react";

export const ALL = "All sites";
export const SAVED = "Saved";

function useCollectionState() {
  const [selection, setSection] = useState(ALL);
  const [query, setQuery] = useState("");
  const scroll = useRef(0);
  return { selection, setSection, query, setQuery, scroll };
}

// Keep a visitor's place during a tour without carrying a search into a new visit.
const Session = createContext<ReturnType<typeof useCollectionState> | null>(
  null,
);

export function GallerySession({ children }: { children: React.ReactNode }) {
  const state = useCollectionState();
  return <Session.Provider value={state}>{children}</Session.Provider>;
}

export function useGallerySession() {
  return useContext(Session)!;
}
