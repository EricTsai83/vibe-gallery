"use client";

import Cover from "./cover";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Select } from "@base-ui/react/select";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Info,
  BriefcaseBusiness,
  Clapperboard,
  CodeXml,
  Compass,
  ArrowRight,
  Play,
  FlaskConical,
  Grid2X2,
  Gamepad2,
  Wrench,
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
import { Switch } from "@/components/ui/switch";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import {
  byName,
  isFeatured,
  matches,
  samples,
  siteId,
  type Site,
} from "./catalog";
import Chooser from "./compare/chooser";
import WorkFrame from "./work-frame";
import Appearance from "./appearance";
import CraneWordmark from "./crane-wordmark";
import { usePreferences } from "./gallery-preferences";
import { ALL, SAVED, useGallerySession } from "./gallery-session";

const categoryIcons: Record<string, LucideIcon> = {
  Animation: Clapperboard,
  Experimental: FlaskConical,
  "E-commerce": ShoppingBag,
  Portfolio: BriefcaseBusiness,
  Studio: PenTool,
  Games: Gamepad2,
  Tools: Wrench,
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

function SiteImage({
  site,
  sizes,
  lead,
}: {
  site: Site;
  sizes?: string;
  lead?: boolean;
}) {
  return site.cover ? (
    <Cover
      src={site.cover}
      alt=""
      unoptimized={!sizes}
      sizes={sizes}
      loading={lead ? "eager" : "lazy"}
      fetchPriority={lead ? "high" : "auto"}
      width={768}
      height={512}
      className="h-auto w-full object-cover"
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
      {site.accession && (
        <span className="accession" title="Collection ID">
          {site.accession}
        </span>
      )}
      {site.category}
      {site.format && <span className="work-format">{site.format}</span>}
      {!site.href && <span className="sample-type">Sample</span>}
    </span>
  );
}

function Exhibit({
  sites,
  collection,
  index,
  onSelect,
}: {
  sites: Site[];
  collection: Site[];
  index: number;
  onSelect: (index: number) => void;
}) {
  const site = sites[index];
  const { saved, bookmark } = usePreferences();
  const id = siteId(site);
  const marked = saved.includes(id);
  const [live, setLive] = useState(false);
  const textRef = useRef<HTMLDivElement>(null);
  function step(by: number) {
    setLive(false);
    textRef.current?.scrollTo(0, 0);
    onSelect((index + by + sites.length) % sites.length);
  }
  return (
    <DialogContent
      showCloseButton={false}
      className="gallery-ui exhibit"
      data-live={live || undefined}
      onKeyDown={(event) => {
        if (
          !event.currentTarget.contains(event.target as Node) ||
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
      <div className="exhibit-head">
        <span>
          {live ? (
            <>
              <b className="live-label">Live</b>
              {site.name}
            </>
          ) : (
            "Site details"
          )}
        </span>
        {sites.length > 1 && (
          <div className="exhibit-pages">
            <button aria-label="Previous work" onClick={() => step(-1)}>
              <ChevronLeft />
            </button>
            <span>
              {index + 1} / {sites.length}
            </span>
            <button aria-label="Next work" onClick={() => step(1)}>
              <ChevronRight />
            </button>
          </div>
        )}
        <DialogClose aria-label="Close details">
          <X />
        </DialogClose>
      </div>
      <div className="exhibit-body" ref={textRef}>
        {live && site.href ? (
          <>
            {" "}
            {site.cue && <p className="live-cue">{site.cue}</p>}
            <div className="live-work">
              <WorkFrame title={site.name} src={site.source ?? site.href} />
            </div>
          </>
        ) : (
          <div className="preview-art" key={id}>
            <span className="ink-frame">
              <span>
                <SiteImage site={site} />
              </span>
            </span>
            {site.href && (
              <button className="try-live" onClick={() => setLive(true)}>
                <Play size={15} fill="currentColor" /> Try it here
              </button>
            )}
          </div>
        )}
        <div className="exhibit-text" aria-live="polite">
          <DialogHeader>
            <CatalogueLine site={site} />
            <DialogTitle>{site.name}</DialogTitle>
          </DialogHeader>
          <DialogDescription>
            {site.reading ?? site.caption ?? "Sample preview"}
          </DialogDescription>
          {site.detail && (
            <div className="design-detail">
              <strong>Design notes</strong>
              {site.detail}
            </div>
          )}
          {site.stack && (
            <details key={id} className="build-details">
              <summary>
                Technology &amp; tests <ChevronDown size={16} />
              </summary>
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
            </details>
          )}
        </div>
      </div>
      <div className="exhibit-bar">
        <button aria-pressed={marked} onClick={() => bookmark(id, !marked)}>
          <Bookmark size={17} fill={marked ? "currentColor" : "none"} />
          {marked ? "Saved" : "Save"}
        </button>
        {!live && site.href && (
          <Chooser sites={collection} visible={[site]} fromDetails />
        )}
        {live && (
          <button className="return-notes" onClick={() => setLive(false)}>
            <Info size={17} /> Details
          </button>
        )}
        {site.href && (
          <Link className="enter-work" href={site.href} prefetch={false}>
            Visit site <ArrowRight size={17} />
          </Link>
        )}
      </div>
    </DialogContent>
  );
}

function SiteCard({
  site,
  lead,
  list,
  saved,
  query,
  onSave,
  onDetails,
}: {
  site: Site;
  lead: boolean;
  list: boolean;
  saved: boolean;
  query: string;
  onSave: (pressed: boolean) => void;
  onDetails: () => void;
}) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const technologies = [...(site.stack ?? []), ...(site.tests ?? [])].filter(
    (name) =>
      terms.some(
        (term) => term.length > 1 && name.toLowerCase().includes(term),
      ),
  );
  const content = (
    <>
      <span className="ink-frame">
        <span>
          <SiteImage
            site={site}
            lead={lead}
            sizes={
              list
                ? "28vw"
                : lead
                  ? "(max-width: 620px) 92vw, 30vw"
                  : "(max-width: 800px) 44vw, 30vw"
            }
          />
        </span>
      </span>
      <span className="entry-copy">
        {list && <CatalogueLine site={site} />}
        <strong className="site-title">
          {site.name}
          {site.href && <ArrowRight aria-hidden="true" />}
        </strong>
        {list && site.caption && (
          <span className="caption">{site.caption}</span>
        )}
        {!list && (
          <span className="entry-category">
            {technologies.length ? (
              technologies.join(" · ")
            ) : site.href ? (
              <>
                {site.format && (
                  <span className="grid-category">{site.category}</span>
                )}
                {site.format ?? site.category}
              </>
            ) : (
              "Preview only"
            )}
          </span>
        )}
      </span>
      {list && site.stack && (
        <span className="entry-tech">
          <span>{site.stack.join(" · ")}</span>
          {site.tests && <span>Tested with {site.tests.join(" · ")}</span>}
        </span>
      )}
    </>
  );
  return (
    <article className={list ? "entry-row" : "entry-card"}>
      {site.href ? (
        <Link className="entry-link" href={site.href} prefetch={false}>
          {content}
        </Link>
      ) : (
        <DialogTrigger
          className="entry-link"
          onClick={onDetails}
          aria-label={`Preview ${site.name} sample`}
        >
          {content}
        </DialogTrigger>
      )}
      <div className="entry-actions">
        {site.href && (site.reading || site.stack) && (
          <DialogTrigger
            className="reading"
            aria-label={`Details for ${site.name}`}
            onClick={onDetails}
          >
            <Info size={18} strokeWidth={1.65} />
            <span>Details</span>
          </DialogTrigger>
        )}
        <Toggle
          title={saved ? "Remove from saved" : "Save site"}
          aria-label={`Save ${site.name}`}
          pressed={saved}
          onPressedChange={onSave}
        >
          <Bookmark
            strokeWidth={1.65}
            className={cn("size-[18px]", saved && "fill-current")}
          />
          <span>{saved ? "Saved" : "Save"}</span>
        </Toggle>
      </div>
    </article>
  );
}

function showFirstResult() {
  const top = document.getElementById("collection")?.offsetHeight ?? 0;
  if (window.scrollY > top) window.scrollTo(0, top);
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
    showFirstResult();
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
        placeholder="Search sites"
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
  const { list, showSamples, update, saved, bookmark } = usePreferences();
  const { selection, setSection, query, setQuery, scroll } =
    useGallerySession();
  const [exhibit, setExhibit] = useState<{
    sites: Site[];
    index: number;
  }>();
  const [notice, setNotice] = useState<{ site: Site; pressed: boolean }>();
  useLayoutEffect(() => {
    const position = scroll.current;
    const restore = requestAnimationFrame(() => window.scrollTo(0, position));
    function remember() {
      scroll.current = window.scrollY;
    }
    window.addEventListener("scroll", remember);
    return () => {
      cancelAnimationFrame(restore);
      window.removeEventListener("scroll", remember);
    };
  }, [scroll]);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(undefined), 4500);
    return () => window.clearTimeout(timeout);
  }, [notice]);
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
  const showPicks = !list && section === ALL && !query.trim();
  const visible = inSection(section);
  if (!showPicks) visible.sort(byName);
  const pickCount = showPicks ? visible.filter(isFeatured).length : 0;
  const emptySaved = section === SAVED && !query.trim();
  function choose(name: string) {
    setSection(name);
    showFirstResult();
  }

  const cards = visible.map((site, index) => (
    <SiteCard
      key={siteId(site)}
      site={site}
      lead={showPicks && index === 0}
      query={query}
      list={list}
      saved={isSaved(site)}
      onDetails={() => setExhibit({ sites: visible, index })}
      onSave={(pressed) => {
        bookmark(siteId(site), pressed);
        setNotice({ site, pressed });
      }}
    />
  ));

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
        {name === SAVED && <Bookmark size={16} />}
        {name}
        <small>{count}</small>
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
        <p>{sites.length} interactive sites built with AI</p>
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
            <Chooser sites={sites} visible={visible} />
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
          </div>
          <Appearance />
        </div>
        <div
          className={query.trim() ? "results-line" : "sr-only"}
          role="status"
        >
          <span>
            {visible.length} {visible.length === 1 ? "site" : "sites"} in{" "}
            {section}
          </span>
          {query.trim() && (
            <button
              onClick={() => {
                setQuery("");
                choose(ALL);
              }}
            >
              Reset filters <X size={14} />
            </button>
          )}
        </div>
        <Dialog
          onOpenChangeComplete={(open) => {
            if (!open) setExhibit(undefined);
          }}
          onOpenChange={(open) => {
            if (open) setNotice(undefined);
          }}
        >
          {pickCount > 0 && (
            <section
              aria-labelledby="featured-heading"
              className="featured-sites"
            >
              <h2 id="featured-heading" className="collection-heading">
                Featured
              </h2>
              <div className="grid ink-grid featured-grid">
                {cards.slice(0, pickCount)}
              </div>
            </section>
          )}
          {visible.length > pickCount && (
            <div>
              {pickCount > 0 && (
                <h2 className="collection-heading">
                  More sites <span>A–Z</span>
                </h2>
              )}
              <div className={cn("grid", list ? "grid-cols-1" : "ink-grid")}>
                {cards.slice(pickCount)}
              </div>
            </div>
          )}
          {exhibit && (
            <Exhibit
              collection={sites}
              sites={exhibit.sites}
              index={exhibit.index}
              onSelect={(index) => setExhibit({ ...exhibit, index })}
            />
          )}
        </Dialog>
        {notice && (
          <div className="bookmark-notice" role="status">
            <Bookmark
              size={16}
              fill={notice.pressed ? "currentColor" : "none"}
            />
            <span>
              {notice.pressed ? "Saved" : "Removed"} {notice.site.name}
            </span>
            <button
              onClick={() => {
                bookmark(siteId(notice.site), !notice.pressed);
                setNotice(undefined);
              }}
            >
              Undo
            </button>
            <button aria-label="Dismiss" onClick={() => setNotice(undefined)}>
              <X size={16} />
            </button>
          </div>
        )}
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
                ? "Bookmark a site to keep it here on this device."
                : "Try a name, a category or a tool like WebGL."}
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
        <a href="https://github.com/EricTsai83/vibe-gallery">
          GitHub <ArrowUpRight size={15} />
        </a>
      </footer>
    </div>
  );
}
