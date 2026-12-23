"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BriefcaseBusiness,
  CodeXml,
  Compass,
  Columns2,
  FileText,
  FlaskConical,
  Grid2X2,
  LayoutGrid,
  List,
  PanelsTopLeft,
  PenTool,
  Search,
  SearchX,
  ShoppingBag,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogTrigger,
  DialogHeader,
  DialogContent,
  DialogTitle,
  DialogClose,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { matches, samples, siteId, type Site } from "./catalog";

const icons: Record<string, LucideIcon> = {
  Portfolio: BriefcaseBusiness,
  Studio: PenTool,
  "E-commerce": ShoppingBag,
  Experimental: FlaskConical,
  Editorial: FileText,
  Tools: Wrench,
  HTML: CodeXml,
};

const ALL = "All sites";
const SAVED = "Saved";
const storageKey = "vibe-gallery:preferences";

const defaults = { saved: [] as string[], showSamples: true, list: false };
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

function usePreferences() {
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

function SiteImage({ site }: { site: Site }) {
  return site.cover ? (
    <Image
      src={site.cover}
      alt=""
      unoptimized
      width={768}
      height={512}
      className="h-auto w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.035]"
    />
  ) : (
    <span className="grid h-full place-content-center justify-items-center gap-2.5 bg-linear-to-br from-[#f7faff] to-[#e4ddff] text-lg font-semibold wrap-anywhere text-primary">
      <CodeXml size={36} />
      {site.name}
    </span>
  );
}

function SiteCard({
  site,
  list,
  saved,
  onSave,
}: {
  site: Site;
  list: boolean;
  saved: boolean;
  onSave: (pressed: boolean) => void;
}) {
  const openClass = cn(
    "group block w-full rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    list && "flex items-center gap-3.5 sm:gap-5",
  );
  const content = (
    <>
      <span
        className={cn(
          "relative block aspect-3/2 overflow-hidden bg-muted ring-1 ring-foreground/5 ring-inset [&>img]:h-full",
          list
            ? "w-25 shrink-0 rounded-lg"
            : "rounded-[10px] sm:rounded-[13px]",
        )}
      >
        <SiteImage site={site} />
      </span>
      <span
        className={cn(
          "grid gap-1 pr-7 sm:pr-10",
          !list && "pt-2 sm:pt-3.5 sm:pl-0.5",
        )}
      >
        <strong className="flex items-center gap-1 text-[15px] leading-tight font-bold tracking-[-.035em] wrap-anywhere group-hover:text-primary sm:text-[17px]">
          {site.name}
          {site.href && <ArrowUpRight className="size-4 shrink-0" />}
        </strong>
        <span className="text-xs text-muted-foreground sm:text-[13px]">
          {site.category}
          {!site.href && " · Sample"}
        </span>
      </span>
    </>
  );
  return (
    <article className={cn("relative min-w-0", list && "border-b py-3")}>
      {site.href ? (
        <Link className={openClass} href={site.href} prefetch={false}>
          {content}
        </Link>
      ) : (
        <Dialog>
          <DialogTrigger
            className={openClass}
            aria-label={`Preview ${site.name} sample`}
          >
            {content}
          </DialogTrigger>
          <DialogContent
            showCloseButton={false}
            className="gallery-ui max-h-[90dvh] gap-0 overflow-auto rounded-2xl p-0 sm:max-w-3xl"
          >
            <DialogHeader className="sticky top-0 z-10 gap-1 bg-popover py-4 pr-16 pl-5">
              <DialogTitle className="text-xl font-bold tracking-tight">
                {site.name}
              </DialogTitle>
              <DialogDescription>
                {site.category} · Sample preview only
              </DialogDescription>
              <DialogClose asChild>
                <Button
                  size="icon-lg"
                  variant="ghost"
                  className="absolute top-4 right-4"
                  aria-label="Close preview"
                >
                  <X className="size-5" />
                </Button>
              </DialogClose>
            </DialogHeader>
            <SiteImage site={site} />
          </DialogContent>
        </Dialog>
      )}
      <Toggle
        aria-label={`Save ${site.name}`}
        pressed={saved}
        onPressedChange={onSave}
        className={cn(
          "absolute -right-1.5 size-9 p-0 text-muted-foreground hover:text-primary aria-pressed:bg-transparent data-[state=on]:bg-transparent data-[state=on]:text-primary sm:size-10",
          list ? "top-1/2 -translate-y-1/2" : "bottom-0 sm:bottom-1",
        )}
      >
        <Bookmark
          className={cn("size-[18px] sm:size-5", saved && "fill-current")}
        />
      </Toggle>
    </article>
  );
}

function SearchBar({
  query,
  onQuery,
}: {
  query: string;
  onQuery: (query: string) => void;
}) {
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.isComposing || document.querySelector('[role="dialog"]'))
        return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        search.current?.focus();
        search.current?.select();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  function clear() {
    onQuery("");
    search.current?.focus();
  }
  return (
    <div className="relative flex min-w-0 flex-1 items-center text-muted-foreground wide:w-[clamp(255px,30vw,500px)] wide:flex-none">
      <Search className="pointer-events-none absolute left-3 size-[18px]" />
      <Input
        ref={search}
        aria-label="Search sites"
        placeholder="Search sites…"
        type="search"
        value={query}
        className="h-10.5 pr-9 pl-10 text-foreground shadow-xs placeholder:text-sm focus-visible:ring-2 lg:pr-16 [&::-webkit-search-cancel-button]:appearance-none"
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") clear();
        }}
      />
      {query ? (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Clear search"
          onClick={clear}
          className="absolute right-1.5"
        >
          <X />
        </Button>
      ) : (
        <Kbd className="absolute right-3 hidden border bg-background lg:flex">
          ⌘ K
        </Kbd>
      )}
    </div>
  );
}

const layoutButton =
  "h-8.5 w-8 px-0 text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-primary data-[state=on]:shadow-sm sm:w-9.5";

export default function Dashboard({ sites }: { sites: Site[] }) {
  const { saved, list, showSamples, update } = usePreferences();
  const [selection, setSection] = useState(ALL);
  const [query, setQuery] = useState("");
  const collection = showSamples ? [...sites, ...samples] : sites;
  const categories = [...new Set(collection.map((site) => site.category))];
  const section =
    selection === SAVED || categories.includes(selection) ? selection : ALL;
  const isSaved = (site: Site) => saved.includes(siteId(site));
  const results = collection.filter((site) => matches(site, query));
  const inSection = (name: string) =>
    results.filter(
      (site) =>
        name === ALL ||
        (name === SAVED ? isSaved(site) : site.category === name),
    );
  const visible = inSection(section);
  const emptySaved = section === SAVED && !query;
  function choose(name: string) {
    setSection(name);
    window.scrollTo(0, 0);
  }

  function filter(name: string, Icon: LucideIcon) {
    return (
      <Button
        key={name}
        variant="ghost"
        aria-pressed={section === name}
        onClick={() => choose(name)}
        className="h-9.5 justify-start gap-1.5 bg-muted px-2 text-[13px] font-semibold tracking-tight text-sidebar-foreground hover:bg-accent aria-pressed:bg-accent aria-pressed:font-bold aria-pressed:text-primary wide:mb-1 wide:h-10.5 wide:w-full wide:gap-3 wide:bg-transparent wide:px-3 wide:text-sm"
      >
        <Icon className="hidden size-4 min-[381px]:block wide:size-[19px]" />
        {name}
        <span className="ml-auto text-xs font-medium tabular-nums opacity-80 wide:text-[13px]">
          {inSection(name).length}
        </span>
      </Button>
    );
  }

  return (
    <div className="gallery-ui min-h-svh bg-background text-[15px] leading-[1.4] font-medium [--pad:4vw] wide:grid wide:grid-cols-[clamp(216px,17.6vw,260px)_minmax(0,1fr)] wide:[--pad:clamp(24px,2.7vw,50px)]">
      <aside className="px-(--pad) wide:sticky wide:top-0 wide:flex wide:h-dvh wide:flex-col wide:overflow-auto wide:border-r wide:bg-sidebar wide:px-4">
        <div className="flex min-h-17.5 items-center wide:min-h-24 wide:px-3">
          <Image
            src="/gallery/logo.svg"
            alt="Vibe Gallery"
            width={174}
            height={28}
            className="h-auto w-38 wide:w-full wide:max-w-[182px]"
            unoptimized
            priority
          />
        </div>
        <nav
          aria-label="Filter sites"
          className="flex gap-1.5 py-0.5 wide:block wide:pb-9"
        >
          <h2 className="mt-4 mb-3 hidden px-3 text-[11px] font-bold tracking-widest text-muted-foreground uppercase wide:block">
            Library
          </h2>
          {filter(ALL, LayoutGrid)}
          {filter(SAVED, Bookmark)}
          <div className="hidden wide:block">
            <h2 className="mt-7 mb-3 px-3 text-[11px] font-bold tracking-widest text-muted-foreground uppercase">
              Categories
            </h2>
            {categories.map((name) =>
              filter(name, icons[name] ?? PanelsTopLeft),
            )}
          </div>
          <NativeSelect
            aria-label="Category"
            value={categories.includes(section) ? section : ""}
            className={cn(
              "min-w-0 max-w-44 rounded-lg bg-muted wide:hidden [&>select]:h-full [&>select]:truncate [&>select]:border-0 [&>select]:text-[13px] [&>select]:font-semibold",
              categories.includes(section) && "bg-accent text-primary",
            )}
            onChange={(e) => choose(e.target.value || ALL)}
          >
            <NativeSelectOption value="">Categories</NativeSelectOption>
            {categories.map((name) => (
              <NativeSelectOption key={name} value={name}>
                {name} ({inSection(name).length})
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </nav>
        <div className="absolute top-3.5 right-(--pad) text-[13px] font-semibold text-sidebar-foreground wide:static wide:mt-auto wide:border-t wide:pt-3.5 wide:pb-5">
          {samples.length > 0 && (
            <label className="flex h-10 items-center justify-between gap-2 rounded-lg wide:px-3 wide:hover:bg-muted">
              Sample sites
              <Switch
                checked={showSamples}
                onCheckedChange={(checked) => {
                  update({ showSamples: checked });
                  if (
                    !checked &&
                    !sites.some((site) => site.category === section) &&
                    section !== SAVED
                  )
                    setSection(ALL);
                }}
              />
            </label>
          )}
          <Button
            asChild
            variant="ghost"
            className="hidden h-10 w-full justify-between px-3 text-[13px] font-semibold wide:flex"
          >
            <a href="https://github.com/EricTsai83">
              GitHub <ArrowUpRight />
            </a>
          </Button>
        </div>
      </aside>
      <main className="min-w-0 px-(--pad) pb-12">
        <header className="sticky top-0 z-10 flex min-h-19 items-center gap-2.5 bg-background lg:gap-4 wide:min-h-24">
          <h1 className="mr-auto hidden items-center gap-2 text-2xl leading-tight font-bold tracking-[-.047em] wide:flex lg:gap-3 lg:text-[29px]">
            {section}
            <Badge
              variant="secondary"
              className="h-6.5 rounded-lg bg-muted text-sm font-semibold tracking-normal text-muted-foreground"
              aria-live="polite"
            >
              {visible.length}
            </Badge>
          </h1>
          <SearchBar
            query={query}
            onQuery={(value) => {
              setQuery(value);
              window.scrollTo(0, 0);
            }}
          />
          <Button
            asChild
            variant="secondary"
            className="h-10.5 gap-2 px-2.5 font-semibold hover:bg-accent min-[1141px]:px-3"
          >
            <Link
              href="/compare/"
              title="Compare sites"
              aria-label="Compare sites"
            >
              <Columns2 className="size-[18px]" />
              <span className="hidden min-[1141px]:inline">Compare</span>
            </Link>
          </Button>
          <ToggleGroup
            type="single"
            value={list ? "list" : "grid"}
            onValueChange={(value) => {
              if (value) update({ list: value === "list" });
            }}
            spacing={1}
            className="shrink-0 rounded-xl bg-muted p-1"
            aria-label="Layout"
          >
            <ToggleGroupItem
              value="grid"
              aria-label="Grid view"
              className={layoutButton}
            >
              <Grid2X2 className="size-[18px]" />
            </ToggleGroupItem>
            <ToggleGroupItem
              value="list"
              aria-label="List view"
              className={layoutButton}
            >
              <List className="size-[18px]" />
            </ToggleGroupItem>
          </ToggleGroup>
        </header>
        <div
          className={cn(
            "grid",
            list
              ? "grid-cols-1"
              : "grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-[clamp(16px,1.7vw,30px)] sm:gap-y-7.5 lg:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]",
          )}
        >
          {visible.map((site) => {
            const id = siteId(site);
            return (
              <SiteCard
                key={id}
                site={site}
                list={list}
                saved={isSaved(site)}
                onSave={(pressed) =>
                  update({
                    saved: pressed
                      ? [...saved, id]
                      : saved.filter((item) => item !== id),
                  })
                }
              />
            );
          })}
        </div>
        {!visible.length && (
          <div className="grid justify-items-center gap-2.5 py-[14vh] text-center">
            {emptySaved ? (
              <Bookmark className="size-10 text-primary" />
            ) : (
              <SearchX className="size-10 text-primary" />
            )}
            <h2 className="text-2xl font-bold tracking-tight">
              {emptySaved ? "No saved sites yet" : "No matches"}
            </h2>
            <p className="text-muted-foreground">
              {emptySaved
                ? "Select the bookmark on a site to save it here."
                : "Try a different search or category."}
            </p>
            <Button
              onClick={() => {
                setQuery("");
                choose(ALL);
              }}
              className="mt-3 h-10 px-4"
            >
              <Compass /> Browse all sites
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
