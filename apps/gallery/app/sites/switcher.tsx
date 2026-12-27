"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ArrowLeft, ArrowRight, ArrowUpLeft, Bookmark, Check, List, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import CraneWordmark from "../crane-wordmark";
import { usePreferences } from "../gallery-preferences";
import WorkFrame from "../work-frame";
import type { LiveSite } from "../catalog";

type Entry = Pick<LiveSite, "name" | "href" | "source" | "themeColor">;

const subscribe = () => () => {};
const stepClass = cn(
  buttonVariants({ variant: "ghost", size: "icon-lg" }),
  "size-10 rounded-none text-(--brass) hover:text-primary focus-visible:ring-inset",
);

export default function SiteViewer({ sites }: { sites: Entry[] }) {
  const pathname = usePathname();
  const index = sites.findIndex(
    (site) => site.href === pathname.replace(/\/?$/, "/"),
  );
  const embedded = useSyncExternalStore(
    subscribe,
    () => window.self !== window.top,
    () => true,
  );
  const site = sites[index];
  if (!site) return null;
  return (
    <>
      {/* Safari extends the outer page's background beyond the iframe. */}
      {site.themeColor && (
        <>
          <style>{`:root { --work-background: ${site.themeColor}; }`}</style>
          <meta name="theme-color" content={site.themeColor} />
        </>
      )}
      {!embedded && <Navigation sites={sites} index={index} />}
      {site.source && (
        <div className="site-viewport">
          <WorkFrame src={site.source} title={site.name} />
        </div>
      )}
    </>
  );
}

function Navigation({ sites, index }: { sites: Entry[]; index: number }) {
  const router = useRouter();
  // Keep the panel mounted after first use for the fade-out and scroll position.
  const [expanded, setOpen] = useState<boolean>();
  const open = expanded === true;
  const { saved, bookmark } = usePreferences();
  const site = sites[index];
  const marked = saved.includes(site.href);
  const panelId = useId();
  const nav = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = useRef<HTMLAnchorElement>(null);
  const previous = sites[(index + sites.length - 1) % sites.length];
  const next = sites[(index + 1) % sites.length];
  const label = open ? "Close gallery menu" : "Open gallery menu";

  function collapse() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (!open) return;
    current.current?.scrollIntoView({ block: "nearest" });
    function dismiss(event: Event) {
      if (!nav.current || !event.composedPath().includes(nav.current))
        setOpen(false);
    }
    // Pointer events inside a work's iframe don't bubble to this document.
    window.addEventListener("blur", dismiss);
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("focusin", dismiss);
    return () => {
      window.removeEventListener("blur", dismiss);
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open, index]);

  // The next key can arrive as soon as aria-current changes. Replace the
  // previous route's handler before the browser can process that input.
  useLayoutEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (event.target !== document.body &&
          !nav.current?.contains(document.activeElement))
      )
        return;

      if (event.key === "?") {
        event.preventDefault();
        trigger.current?.focus({ preventScroll: true });
        setOpen(!open);
      } else if (event.key === "Escape" && open) {
        event.preventDefault();
        collapse();
      } else if (
        !event.shiftKey &&
        (event.key === "ArrowLeft" || event.key === "ArrowRight")
      ) {
        event.preventDefault();
        router.push(event.key === "ArrowLeft" ? previous.href : next.href);
      }
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, [open, previous, next, router]);

  return (
    <nav
      ref={nav}
      aria-label="Gallery navigation"
      data-open={open}
      className="gallery-ui site-switcher fixed z-[100] overflow-clip rounded-md border"
    >
      <Button
        ref={trigger}
        variant="ghost"
        size="icon-lg"
        className="site-toggle absolute top-0 right-0 z-10 size-(--toggle) flex-col focus-visible:ring-inset"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        aria-keyshortcuts="?"
        title={label + " (?)"}
        onClick={() => setOpen(!open)}
      >
        {open ? (
          <X className="size-5" />
        ) : (
          <>
            <List className="size-[22px]" strokeWidth={1.8} />
            <span className="site-menu-label">Menu</span>
          </>
        )}
      </Button>
      <div
        id={panelId}
        inert={!open}
        className="site-menu absolute top-0 right-0 flex flex-col"
      >
        {expanded !== undefined && (
          <>
            <Link
              className="flex h-11 shrink-0 items-center gap-2 self-start px-3 text-(--brass) hover:text-primary focus-visible:outline-2 -outline-offset-2 focus-visible:outline-ring"
              href="/"
              scroll={false}
              aria-label="Back to gallery"
              title="Back to gallery"
            >
              <ArrowUpLeft size={16} />
              <span className="gallery-wordmark text-xl">
                <CraneWordmark />
              </span>
            </Link>
            <Button
              className="absolute top-0 right-11 size-11 text-(--brass) hover:text-primary focus-visible:ring-inset"
              variant="ghost"
              size="icon-lg"
              aria-pressed={marked}
              aria-label={`Save ${site.name}`}
              title={marked ? "Remove from saved" : "Save site"}
              onClick={() => bookmark(site.href, !marked)}
            >
              <Bookmark fill={marked ? "currentColor" : "none"} />
            </Button>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-y border-(--mount) bg-popover p-1.5 [scrollbar-width:thin]">
              {sites.map((site, i) => (
                <Link
                  key={site.href}
                  ref={i === index ? current : undefined}
                  className="flex h-9 items-center gap-3 rounded-sm px-2.5 hover:bg-muted focus-visible:outline-2 -outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-secondary aria-[current=page]:text-primary pointer-coarse:h-10.5"
                  href={site.href}
                  prefetch={false}
                  aria-current={i === index ? "page" : undefined}
                  onNavigate={collapse}
                >
                  <span aria-hidden="true" className="site-number">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="site-name truncate">{site.name}</span>
                  {i === index && <Check className="ml-auto shrink-0" size={15} />}
                </Link>
              ))}
            </div>
            <div className="flex shrink-0 items-center">
              <Link
                className={stepClass}
                prefetch={false}
                href={previous.href}
                onNavigate={collapse}
                aria-label={`Previous site: ${previous.name}`}
                aria-keyshortcuts="ArrowLeft"
                title={previous.name + " (←)"}
              >
                <ArrowLeft />
              </Link>
              <span
                aria-live="polite"
                className="site-name flex-1 truncate text-center"
              >
                {site.name}
              </span>
              <Link
                className={stepClass}
                prefetch={false}
                href={next.href}
                onNavigate={collapse}
                aria-label={`Next site: ${next.name}`}
                aria-keyshortcuts="ArrowRight"
                title={next.name + " (→)"}
              >
                <ArrowRight />
              </Link>
            </div>
          </>
        )}
      </div>
    </nav>
  );
}
