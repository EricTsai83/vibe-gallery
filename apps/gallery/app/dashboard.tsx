"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Select } from "@base-ui/react/select";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  BookOpen,
  BriefcaseBusiness,
  Clapperboard,
  CodeXml,
  Compass,
  Columns2,
  FlaskConical,
  Grid2X2,
  List,
  Newspaper,
  PenTool,
  Search,
  SearchX,
  Shapes,
  ShoppingBag,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { Switch } from "@/components/ui/switch";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { matches, samples, siteId, type Site } from "./catalog";
import Appearance from "./appearance";
import CraneWordmark from "./crane-wordmark";
import { usePreferences } from "./gallery-preferences";

const ALL = "All sites";
const SAVED = "Saved";

const categoryIcons: Record<string, LucideIcon> = {
  Animation: Clapperboard,
  Experimental: FlaskConical,
  "E-commerce": ShoppingBag,
  Portfolio: BriefcaseBusiness,
  Studio: PenTool,
  Editorial: Newspaper,
};

function CategorySelect({
  section,
  options,
  onChoose,
}: {
  section: string;
  options: { name: string; count: number }[];
  onChoose: (name: string) => void;
}) {
  const active = options.find(({ name }) => name !== ALL && name === section);
  const Icon = categoryIcons[section] ?? Shapes;

  return (
    <Select.Root
      value={section === SAVED ? null : section}
      onValueChange={(value) => onChoose(value ?? ALL)}
      modal={false}
    >
      <Select.Trigger
        aria-label="Category"
        className="category-trigger"
        data-active={active ? true : undefined}
      >
        <Icon size={16} strokeWidth={1.75} />
        <Select.Value className="truncate">
          {active?.name ?? "Category"}
        </Select.Value>
        {active && <small>{active.count}</small>}
        <ChevronDown size={15} />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          align="start"
          alignItemWithTrigger={false}
          sideOffset={8}
          collisionPadding={12}
          className="z-40"
        >
          <Select.Popup
            className="gallery-ui category-menu"
            aria-label="Category"
          >
            {options.map(({ name, count }) => {
              const ItemIcon = categoryIcons[name] ?? Shapes;
              return (
                <Select.Item
                  key={name}
                  value={name}
                  className="category-option"
                >
                  <ItemIcon size={16} strokeWidth={1.75} />
                  <Select.ItemText>
                    {name === ALL ? "All categories" : name}
                  </Select.ItemText>
                  <Select.ItemIndicator>
                    <Check size={15} strokeWidth={2.25} />
                  </Select.ItemIndicator>
                  <small>{count}</small>
                </Select.Item>
              );
            })}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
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
    <span className="grid h-full place-content-center justify-items-center gap-2.5 bg-muted text-lg font-semibold wrap-anywhere text-primary">
      <CodeXml size={36} />
      {site.name}
    </span>
  );
}

function CatalogueLine({ site }: { site: Site }) {
  return (
    <span className="catalogue-line">
      {site.accession && <span className="accession">{site.accession}</span>}
      {site.category}
      {!site.href && <span className="sample-type">Sample</span>}
    </span>
  );
}

function Exhibit({
  sites,
  index,
  onSelect,
}: {
  sites: Site[];
  index: number;
  onSelect: (index: number) => void;
}) {
  const site = sites[index];
  const textRef = useRef<HTMLDivElement>(null);
  function step(by: number) {
    textRef.current?.scrollTo(0, 0);
    onSelect((index + by + sites.length) % sites.length);
  }
  return (
    <DialogContent
      showCloseButton={false}
      className="gallery-ui exhibit"
      onKeyDown={(event) => {
        if (
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          sites.length < 2
        )
          return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          step(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <DialogClose
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            className="absolute right-3 top-3"
          />
        }
        aria-label="Close preview"
      >
        <X className="size-5" />
      </DialogClose>
      <span className="ink-frame">
        <span>
          <SiteImage site={site} />
        </span>
      </span>
      <div className="exhibit-text" aria-live="polite" ref={textRef}>
        <DialogHeader>
          <CatalogueLine site={site} />
          <DialogTitle>{site.name}</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          {site.reading ?? site.caption ?? "Sample preview"}
        </DialogDescription>
        {site.stack && (
          <dl className="stack-details">
            <dt>Built with</dt>
            <dd>{site.stack.join(" · ")}</dd>
            {site.tests && (
              <>
                <dt>Tested with</dt>
                <dd>{site.tests.join(" · ")}</dd>
              </>
            )}
          </dl>
        )}
      </div>
      {(site.href || sites.length > 1) && (
        <div className="exhibit-bar">
          {site.href && (
            <Link className="enter-work" href={site.href} prefetch={false}>
              Visit site <ArrowUpRight size={16} />
            </Link>
          )}
          {sites.length > 1 && (
            <div className="exhibit-pages">
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label="Previous work"
                onClick={() => step(-1)}
              >
                <ChevronLeft />
              </Button>
              <span>
                {index + 1} / {sites.length}
              </span>
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label="Next work"
                onClick={() => step(1)}
              >
                <ChevronRight />
              </Button>
            </div>
          )}
        </div>
      )}
    </DialogContent>
  );
}

function SiteCard({
  sites,
  index,
  list,
  saved,
  onSave,
}: {
  sites: Site[];
  index: number;
  list: boolean;
  saved: boolean;
  onSave: (pressed: boolean) => void;
}) {
  const site = sites[index];
  const [page, setPage] = useState(index);
  const openClass =
    "entry-link group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  const content = (
    <>
      <span className="ink-frame">
        <span>
          <SiteImage site={site} />
        </span>
      </span>
      {list && <CatalogueLine site={site} />}
      <span className="entry-copy">
        <strong className="site-title">
          {site.name}
          {site.href && <ArrowUpRight aria-hidden="true" />}
        </strong>
        {!list && !site.stack && (
          <span className="entry-category">
            {site.href ? site.category : "Preview only"}
          </span>
        )}
        {site.stack && (
          <span className="entry-category stack-line">
            {(list ? site.stack : site.stack.slice(0, 2)).join(" · ")}
          </span>
        )}
        {list && site.tests && (
          <span className="entry-category">
            Tested with {site.tests.join(" · ")}
          </span>
        )}
        {list && site.caption && (
          <span className="caption">{site.caption}</span>
        )}
      </span>
    </>
  );
  return (
    <article className={list ? "entry-row" : "entry-card"}>
      <Dialog
        onOpenChange={(open) => {
          if (open) setPage(index);
        }}
      >
        {site.href ? (
          <Link
            className={openClass}
            href={site.href}
            prefetch={false}
            title="Visit site"
          >
            {content}
          </Link>
        ) : (
          <DialogTrigger
            className={openClass}
            aria-label={`Preview ${site.name} sample`}
            title="Preview sample"
          >
            {content}
          </DialogTrigger>
        )}
        <div className="entry-actions">
          {site.href && (site.reading || site.stack) && (
            <DialogTrigger
              className="reading"
              aria-label={`Curator’s note for ${site.name}`}
              title="Notes, tech stack and tests"
            >
              <BookOpen size={16} strokeWidth={1.5} />
              <span>Notes</span>
            </DialogTrigger>
          )}
          <Toggle
            title={saved ? "Remove from saved" : "Save site"}
            aria-label={`Save ${site.name}`}
            pressed={saved}
            onPressedChange={onSave}
            className="size-9 p-0 text-muted-foreground hover:text-primary aria-pressed:bg-transparent aria-pressed:text-primary"
          >
            <Bookmark
              strokeWidth={1.55}
              className={cn("size-[17px]", saved && "fill-current")}
            />
          </Toggle>
        </div>
        <Exhibit
          sites={sites}
          index={sites[page] ? page : index}
          onSelect={setPage}
        />
      </Dialog>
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
    // The static input accepts text before React attaches onChange.
    if (search.current?.value) onQuery(search.current.value);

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
  }, [onQuery]);
  function change(value: string) {
    onQuery(value);
    window.scrollTo(0, 0);
  }
  function clear() {
    change("");
    search.current?.focus();
  }
  return (
    <div className="ink-search relative flex min-w-0 flex-1 items-center text-muted-foreground">
      <Search className="pointer-events-none absolute left-2.5 size-[17px]" />
      <Input
        ref={search}
        aria-label="Search sites"
        title="Search sites, technologies or test tools"
        placeholder="Sites or tech"
        type="search"
        value={query}
        className="h-10 pr-9 pl-9 text-foreground shadow-xs placeholder:text-sm focus-visible:ring-2 [&::-webkit-search-cancel-button]:appearance-none"
        onChange={(e) => change(e.target.value)}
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
        <Kbd className="absolute right-2.5 hidden bg-transparent">⌘ K</Kbd>
      )}
    </div>
  );
}

const layoutButton =
  "h-8.5 w-8 px-0 text-muted-foreground aria-pressed:bg-transparent aria-pressed:text-primary sm:w-9.5";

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

  function filter(name: string) {
    const count = inSection(name).length;
    return (
      <Button
        key={name}
        variant="ghost"
        aria-label={name}
        aria-pressed={section === name}
        onClick={() => choose(name)}
        className="ink-filter"
      >
        {name}
        {(name === ALL || count > 0) && <small>{count}</small>}
      </Button>
    );
  }

  return (
    <div className="gallery-ui ink-gallery min-h-svh bg-background">
      <header id="collection" className="scroll-header">
        <h1>
          <span
            role="img"
            aria-label="Vibe Gallery"
            className="gallery-wordmark"
          >
            <CraneWordmark />
          </span>
        </h1>
      </header>
      <main>
        <div className="ink-toolbar">
          <nav aria-label="Filter sites">
            {filter(ALL)}
            {filter(SAVED)}
            <CategorySelect
              section={section}
              options={[ALL, ...categories].map((name) => ({
                name,
                count: inSection(name).length,
              }))}
              onChoose={choose}
            />
            {samples.length > 0 && (
              <label className="sample-choice">
                <span className="sample-label">Show samples</span>
                <span className="sample-short" aria-hidden="true">
                  Samples
                </span>
                <Switch
                  size="sm"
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
          </nav>
          <div className="ink-actions">
            <SearchBar query={query} onQuery={setQuery} />
            <Link
              className={cn(
                buttonVariants({ variant: "secondary" }),
                "h-9.5 gap-2 px-2.5 font-medium hover:bg-accent min-[1240px]:px-3",
              )}
              href="/compare/"
              prefetch={false}
              title="Compare sites"
              aria-label="Compare sites"
            >
              <Columns2 className="size-[17px]" />
              <span className="hidden min-[1060px]:inline">Compare</span>
            </Link>
            <ToggleGroup
              value={[list ? "list" : "grid"]}
              onValueChange={([value]) => {
                if (value) update({ list: value === "list" });
              }}
              spacing={0}
              className="layout-switch shrink-0"
              aria-label="Layout"
            >
              <ToggleGroupItem
                value="grid"
                title="Grid view"
                aria-label="Grid view"
                className={layoutButton}
              >
                <Grid2X2 className="size-[17px]" />
              </ToggleGroupItem>
              <ToggleGroupItem
                value="list"
                title="List view"
                aria-label="List view"
                className={layoutButton}
              >
                <List className="size-[17px]" />
              </ToggleGroupItem>
            </ToggleGroup>
            <Appearance />
          </div>
        </div>
        <span className="sr-only" aria-live="polite">
          {section}, {visible.length} {visible.length === 1 ? "site" : "sites"}
        </span>
        <div className={cn("grid", list ? "grid-cols-1" : "ink-grid")}>
          {visible.map((site, index) => {
            const id = siteId(site);
            return (
              <SiteCard
                key={id}
                sites={visible}
                index={index}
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
          <div className="empty-collection grid justify-items-center gap-2.5 py-[14vh] text-center">
            {emptySaved ? (
              <Bookmark className="size-10 text-primary" />
            ) : (
              <SearchX className="size-10 text-primary" />
            )}
            <h2 className="text-2xl font-bold tracking-tight">
              {emptySaved ? "No saved sites yet" : "No matching sites"}
            </h2>
            <p className="text-muted-foreground">
              {emptySaved
                ? "Use the bookmark on a site to save it here."
                : "Try another keyword or category."}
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
      <footer className="ink-footer">
        <span>Vibe Gallery</span>
        <a href="#collection" className="back-top">
          Back to top <ArrowUpRight size={15} className="-rotate-45" />
        </a>
        <a href="https://github.com/EricTsai83">
          GitHub <ArrowUpRight size={15} />
        </a>
      </footer>
    </div>
  );
}
