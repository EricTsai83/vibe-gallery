"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronsUpDown,
  LayoutGrid,
  X,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LiveSite } from "../catalog";

type Entry = Pick<LiveSite, "name" | "href">;

const subscribe = () => () => {};
const stepClass = cn(
  buttonVariants({ variant: "ghost", size: "icon-lg" }),
  "size-10 rounded-none focus-visible:ring-inset",
);

export default function Switcher({ sites }: { sites: Entry[] }) {
  const pathname = usePathname();
  const index = sites.findIndex(
    (site) => site.href === pathname.replace(/\/?$/, "/"),
  );
  const embedded = useSyncExternalStore(
    subscribe,
    () => window.self !== window.top,
    () => true,
  );
  if (embedded || index < 0) return null;
  return <Navigation sites={sites} index={index} />;
}

function Navigation({ sites, index }: { sites: Entry[]; index: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const nav = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = useRef<HTMLAnchorElement>(null);
  const previous = sites[(index + sites.length - 1) % sites.length];
  const next = sites[(index + 1) % sites.length];
  const label = open ? "Hide gallery controls" : "Show gallery controls";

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

  useEffect(() => {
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
      className="gallery-ui site-switcher fixed z-[100] overflow-clip rounded-lg border border-border bg-popover shadow-lg"
    >
      <Button
        ref={trigger}
        variant="ghost"
        size="icon-lg"
        className="absolute top-0 right-0 z-10 size-(--toggle) focus-visible:ring-inset"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        aria-keyshortcuts="?"
        title={label + " (?)"}
        onClick={() => setOpen(!open)}
      >
        {open ? <X /> : <ChevronsUpDown />}
      </Button>
      <div
        id={panelId}
        inert={!open}
        className="site-menu absolute top-0 right-0 flex flex-col"
      >
        <Link
          className="flex h-(--toggle) shrink-0 items-center gap-2 self-start px-3 text-xs font-semibold text-muted-foreground hover:text-primary focus-visible:outline-2 -outline-offset-2 focus-visible:outline-ring"
          href="/"
        >
          <LayoutGrid size={15} /> Back to gallery
        </Link>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-y p-1.5 [scrollbar-width:thin]">
          {sites.map((site, i) => (
            <Link
              key={site.href}
              ref={i === index ? current : undefined}
              className="flex h-9 items-center gap-3 rounded-md px-2.5 text-sm font-medium hover:bg-muted focus-visible:outline-2 -outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-accent aria-[current=page]:text-primary pointer-coarse:h-10"
              href={site.href}
              prefetch={false}
              aria-current={i === index ? "page" : undefined}
              onNavigate={collapse}
            >
              <span
                aria-hidden="true"
                className="text-xs tabular-nums opacity-70"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="truncate">{site.name}</span>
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
            className="flex-1 truncate border-x px-2 text-center text-sm font-medium"
          >
            {sites[index].name}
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
      </div>
    </nav>
  );
}
