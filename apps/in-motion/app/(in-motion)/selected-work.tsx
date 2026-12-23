"use client";

import { useState } from "react";
import type { Project } from "./works";

const featured: Project[] = [
  [
    "estack",
    "Skills for coding agents",
    "https://github.com/EricTsai83/estack",
  ],
  ["recordstuff", "Local screen recorder", "https://record.ericts.com"],
  ["drawstuff", "Shared whiteboard", "https://draw.ericts.com"],
  ["ericts/ui", "Components in motion", "https://ui.ericts.com"],
];

export default function SelectedWork({ works }: { works: Project[] }) {
  const projects = [...featured, ...works];
  const [index, setIndex] = useState(0);
  const [name, description, href] = projects[index];
  const count = projects.length;
  const move = (step: number) => setIndex((i) => (i + step + count) % count);

  return (
    <div className="moon-project absolute">
      <div className="pair flex items-center justify-between">
        <span>Selected work</span>
        <div className="flex items-center">
          <button
            className="grid place-items-center hover:text-white"
            aria-label="Previous project"
            onClick={() => move(-1)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 12H4m6 6-6-6 6-6" />
            </svg>
          </button>
          <button
            className="grid place-items-center hover:text-white"
            aria-label="Next project"
            onClick={() => move(1)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 12h16m-6-6 6 6-6 6" />
            </svg>
          </button>
        </div>
      </div>
      <div aria-live="polite">
        <a className="grid grid-cols-[auto_1fr]" href={href}>
          <span className="row-span-2">
            {String(index + 1).padStart(2, "0")} /{" "}
            {String(count).padStart(2, "0")}
          </span>
          <strong className="truncate" title={name}>
            {name}{" "}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 18 18 6M6 6h12v12" />
            </svg>
          </strong>
          {description}
        </a>
      </div>
    </div>
  );
}
