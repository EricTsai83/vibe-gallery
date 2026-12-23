"use client";

import { Popover } from "@base-ui/react/popover";
import { Monitor, Moon, Sun, X } from "lucide-react";
import { useTheme } from "next-themes";

const modes = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export default function Appearance() {
  const { theme, setTheme } = useTheme();

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label="Appearance"
        title="Appearance"
        className="appearance-choice grid size-9 place-items-center rounded-sm"
      >
        <Sun className="size-4.5 dark:hidden" />
        <Moon className="hidden size-4.5 dark:block" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          align="end"
          sideOffset={10}
          collisionPadding={12}
          className="z-40"
        >
          <Popover.Popup className="gallery-ui appearance-panel">
            <Popover.Title>Appearance</Popover.Title>
            <Popover.Close aria-label="Close appearance">
              <X size={17} />
            </Popover.Close>
            <fieldset>
              <legend>Color mode</legend>
              {modes.map(({ value, label, icon: Icon }) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={theme === value}
                  onClick={() => setTheme(value)}
                >
                  <Icon size={15} /> {label}
                </button>
              ))}
            </fieldset>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
