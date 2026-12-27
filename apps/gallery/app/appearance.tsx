"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export default function Appearance() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <button
      type="button"
      title="Toggle color theme"
      className="appearance-choice grid size-9 place-items-center rounded-sm"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Moon className="size-4.5 dark:hidden" />
      <span className="sr-only dark:hidden">Switch to dark mode</span>
      <Sun className="hidden size-4.5 dark:block" />
      <span className="sr-only hidden dark:block">Switch to light mode</span>
    </button>
  );
}
