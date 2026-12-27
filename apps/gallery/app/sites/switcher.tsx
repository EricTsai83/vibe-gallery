"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Popover } from "@base-ui/react/popover";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  ChevronDown,
  ChevronUp,
  PanelsTopLeft,
  X,
} from "lucide-react";
import { usePreferences } from "../gallery-preferences";
import type { LiveSite } from "../catalog";

type Entry = Pick<
  LiveSite,
  "name" | "href" | "compact" | "cover" | "format" | "category"
>;

const compact = "(max-width: 760px), (max-height: 450px)";
function subscribe(notify: () => void) {
  const media = window.matchMedia(compact);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}
function navigationMode() {
  if (window.self !== window.top) return "embedded";
  return window.matchMedia(compact).matches ? "compact" : "wide";
}

export default function Switcher({ sites }: { sites: Entry[] }) {
  const pathname = usePathname();
  const index = sites.findIndex(
    (site) => site.href === pathname.replace(/\/?$/, "/"),
  );
  const [preference, setCollapsed] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const { saved, bookmark } = usePreferences();
  const mode = useSyncExternalStore(
    subscribe,
    navigationMode,
    () => "embedded",
  );
  if (mode === "embedded" || index < 0) return null;
  const current = sites[index];
  const collapsed = preference ?? (current.compact || mode === "compact");
  const previous = sites[(index + sites.length - 1) % sites.length];
  const next = sites[(index + 1) % sites.length];
  const marked = saved.includes(current.href);
  return (
    <nav
      className="gallery-ui work-dock"
      data-expanded={!collapsed || undefined}
      aria-label="Gallery navigation"
    >
      {collapsed ? (
        <button
          aria-label="Show gallery controls"
          title="Show gallery controls"
          onClick={() => setCollapsed(false)}
        >
          <PanelsTopLeft /> Gallery <span>{current.name}</span> <ChevronUp />
        </button>
      ) : (
        <div>
          <Link
            href="/"
            scroll={false}
            aria-label="Back to gallery"
            title="Back to gallery"
          >
            <LayoutGrid />
            <span className="dock-label">Gallery</span>
          </Link>
          <Link
            prefetch={false}
            href={previous.href}
            aria-label={`Previous site: ${previous.name}`}
            title={previous.name}
          >
            <ChevronLeft /> Prev
          </Link>
          <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger
              className="work-index"
              aria-label="Browse all sites"
              title={`${current.name} · Browse all sites`}
            >
              <span>
                {index + 1} / {sites.length}
              </span>
              <span>
                {mode === "wide" ? current.name : "Sites"} <ChevronUp />
              </span>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner
                className="z-[101]"
                side="top"
                align="center"
                collisionPadding={10}
                sideOffset={8}
              >
                <Popover.Popup className="gallery-ui work-menu">
                  <div>
                    <Popover.Title>All {sites.length} sites</Popover.Title>
                    <Popover.Close aria-label="Close site list">
                      <X />
                    </Popover.Close>
                  </div>
                  <div className="work-options">
                    {sites.map((site, i) => (
                      <Link
                        key={site.href}
                        href={site.href}
                        prefetch={false}
                        aria-label={site.name}
                        aria-current={i === index ? "page" : undefined}
                        onClick={() => setOpen(false)}
                      >
                        {site.cover && (
                          <Image
                            src={site.cover}
                            unoptimized
                            alt=""
                            width={66}
                            height={44}
                          />
                        )}
                        <span>
                          {site.name}
                          <small>
                            {site.category}
                            {site.format && ` · ${site.format}`}
                          </small>
                        </span>
                        {i === index && <span>Now</span>}
                      </Link>
                    ))}
                  </div>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
          <Link
            prefetch={false}
            href={next.href}
            aria-label={`Next site: ${next.name}`}
            title={next.name}
          >
            <ChevronRight />{" "}
            <span>
              Next <span className="next-title">{next.name}</span>
            </span>
          </Link>
          <button
            aria-pressed={marked}
            aria-label={`Save ${current.name}`}
            title={marked ? "Remove from saved" : "Save site"}
            onClick={() => bookmark(current.href, !marked)}
          >
            <Bookmark fill={marked ? "currentColor" : "none"} />
            {marked ? "Saved" : "Save"}
          </button>
          <button
            aria-label="Hide gallery controls"
            title="Hide gallery controls"
            onClick={() => setCollapsed(true)}
          >
            <ChevronDown /> Hide
          </button>
        </div>
      )}
    </nav>
  );
}
