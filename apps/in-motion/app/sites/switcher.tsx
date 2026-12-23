"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  PanelRightClose,
  PanelsTopLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Entry = { name: string; href: string };

const control = {
  variant: "ghost",
  size: "icon-lg",
  className:
    "font-semibold hover:bg-white/15 hover:text-white focus-visible:ring-white aria-[current=page]:bg-[#704fff]",
} as const;

const subscribe = () => () => {};

export default function Switcher({ sites }: { sites: Entry[] }) {
  const pathname = usePathname();
  const index = sites.findIndex(
    (site) => site.href === pathname.replace(/\/?$/, "/"),
  );
  const [collapsed, setCollapsed] = useState<boolean | null>(null);
  const embedded = useSyncExternalStore(
    subscribe,
    () => window.self !== window.top,
    () => true,
  );
  if (embedded || index < 0) return null;
  const previous = sites[(index + sites.length - 1) % sites.length];
  const next = sites[(index + 1) % sites.length];

  return (
    <nav
      className="gallery-ui fixed top-[max(16px,env(safe-area-inset-top))] right-3.5 z-[100] rounded-[14px] bg-[#191923ed] p-1 text-[#fcfcff] shadow-lg ring-1 ring-white/15 ring-inset backdrop-blur-lg compact-dock:top-[max(9px,env(safe-area-inset-top))] compact-dock:right-[9px]"
      aria-label="Gallery navigation"
    >
      {collapsed !== false && (
        <Button
          {...control}
          className={cn(
            control.className,
            collapsed === null && "hidden compact-dock:inline-flex",
          )}
          aria-label="Show gallery controls"
          title="Show gallery controls"
          onClick={() => setCollapsed(false)}
        >
          <PanelsTopLeft className="size-4.5" />
        </Button>
      )}
      {collapsed !== true && (
        <div
          className={cn(
            "flex flex-col gap-[3px] compact-dock:flex-row",
            collapsed === null && "compact-dock:hidden",
          )}
        >
          <Button asChild {...control}>
            <Link href="/" aria-label="Back to gallery" title="Back to gallery">
              <LayoutGrid className="size-4.5" />
            </Link>
          </Button>
          <Button asChild {...control}>
            <Link
              prefetch={false}
              href={previous.href}
              aria-label={`Previous site: ${previous.name}`}
              title={previous.name}
            >
              <ChevronLeft className="size-4.5" />
            </Link>
          </Button>
          <div className="flex max-h-[42dvh] flex-col gap-[3px] overflow-auto border-y border-white/20 py-[3px] [scrollbar-width:thin] compact-dock:max-w-[calc(100vw-190px)] compact-dock:flex-row compact-dock:border-x compact-dock:border-y-0 compact-dock:px-[3px] compact-dock:py-0">
            {sites.map((site, i) => (
              <Button key={site.href} asChild {...control}>
                <Link
                  href={site.href}
                  prefetch={false}
                  title={site.name}
                  aria-label={site.name}
                  aria-current={i === index ? "page" : undefined}
                >
                  {i + 1}
                </Link>
              </Button>
            ))}
          </div>
          <Button asChild {...control}>
            <Link
              prefetch={false}
              href={next.href}
              aria-label={`Next site: ${next.name}`}
              title={next.name}
            >
              <ChevronRight className="size-4.5" />
            </Link>
          </Button>
          <Button
            {...control}
            aria-label="Hide gallery controls"
            title="Hide gallery controls"
            onClick={() => setCollapsed(true)}
          >
            <PanelRightClose className="size-4.5" />
          </Button>
        </div>
      )}
    </nav>
  );
}
