"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import {
  ArrowUpRight,
  Bookmark,
  BriefcaseBusiness,
  ChevronDown,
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
    <Image src={site.cover} alt="" unoptimized width={768} height={512} />
  ) : (
    <span className="placeholder">
      <CodeXml size={44} />
      {site.name}
    </span>
  );
}

function SamplePreview({
  dialog,
  site,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  site: Site | null;
}) {
  return (
    <dialog
      ref={dialog}
      aria-labelledby="preview-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
    >
      {site && (
        <div>
          <div className="preview-heading">
            <div>
              <h2 id="preview-title">{site.name}</h2>
              <p>{site.category} · Sample preview only</p>
            </div>
            <form method="dialog">
              <button aria-label="Close preview">
                <X />
              </button>
            </form>
          </div>
          <SiteImage site={site} />
        </div>
      )}
    </dialog>
  );
}

export default function Dashboard({ sites }: { sites: Site[] }) {
  const { saved, list, showSamples, update } = usePreferences();
  const [selection, setSection] = useState(ALL);
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<Site | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.isComposing || dialog.current?.open) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        search.current?.select();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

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

  function filter(name: string, Icon: LucideIcon) {
    return (
      <button
        key={name}
        aria-pressed={section === name}
        onClick={() => {
          setSection(name);
          window.scrollTo(0, 0);
        }}
      >
        <Icon />
        {name}
        <span>{inSection(name).length}</span>
      </button>
    );
  }

  return (
    <div className="gallery">
      <aside>
        <div className="brand">
          <Image
            src="/gallery/logo.svg"
            alt="Vibe Gallery"
            width={174}
            height={28}
            unoptimized
            priority
          />
        </div>
        <nav aria-label="Filter sites">
          <h2>Library</h2>
          {filter(ALL, LayoutGrid)}
          {filter(SAVED, Bookmark)}
          <h2>Categories</h2>
          <div className="categories">
            {categories.map((name) =>
              filter(name, icons[name] ?? PanelsTopLeft),
            )}
          </div>
          <label className="picker" data-active={categories.includes(section)}>
            <select
              aria-label="Category"
              value={categories.includes(section) ? section : ""}
              onChange={(event) => setSection(event.target.value || ALL)}
            >
              <option value="">Categories</option>
              {categories.map((name) => (
                <option key={name} value={name}>
                  {name} ({inSection(name).length})
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>
        </nav>
        <div className="options">
          {samples.length > 0 && (
            <button
              role="switch"
              aria-checked={showSamples}
              onClick={() => {
                update({ showSamples: !showSamples });
                if (
                  showSamples &&
                  !sites.some((site) => site.category === section) &&
                  section !== SAVED
                )
                  setSection(ALL);
              }}
            >
              <span>Sample sites</span>
              <span className="switch" />
            </button>
          )}
          <a href="https://github.com/EricTsai83">
            GitHub <ArrowUpRight />
          </a>
        </div>
      </aside>
      <main>
        <header>
          <h1>
            {section} <span aria-live="polite">{visible.length}</span>
          </h1>
          <div className="search">
            <Search />
            <input
              ref={search}
              aria-label="Search sites"
              placeholder="Search sites…"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                window.scrollTo(0, 0);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") setQuery("");
              }}
            />
            {query ? (
              <button
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  search.current?.focus();
                }}
              >
                <X />
              </button>
            ) : (
              <kbd>⌘ K</kbd>
            )}
          </div>
          <Link
            className="compare"
            href="/compare/"
            title="Compare sites"
            aria-label="Compare sites"
          >
            <Columns2 />
            <span>Compare</span>
          </Link>
          <div className="views" role="group" aria-label="Layout">
            <button
              aria-label="Grid view"
              aria-pressed={!list}
              onClick={() => update({ list: false })}
            >
              <Grid2X2 />
            </button>
            <button
              aria-label="List view"
              aria-pressed={list}
              onClick={() => update({ list: true })}
            >
              <List />
            </button>
          </div>
        </header>
        <div className={list ? "sites rows" : "sites"}>
          {visible.map((site) => {
            const id = siteId(site);
            const content = (
              <>
                <span className="cover">
                  <SiteImage site={site} />
                </span>
                <span className="caption">
                  <strong>
                    {site.name}
                    {site.href && <ArrowUpRight />}
                  </strong>
                  <span>
                    {site.category}
                    {!site.href && " · Sample"}
                  </span>
                </span>
              </>
            );
            return (
              <article key={id}>
                {site.href ? (
                  <Link className="open" href={site.href} prefetch={false}>
                    {content}
                  </Link>
                ) : (
                  <button
                    className="open"
                    aria-haspopup="dialog"
                    aria-label={`Preview ${site.name} sample`}
                    onClick={() => {
                      setPreview(site);
                      dialog.current?.showModal();
                    }}
                  >
                    {content}
                  </button>
                )}
                <button
                  className="save"
                  aria-label={`Save ${site.name}`}
                  aria-pressed={isSaved(site)}
                  onClick={() =>
                    update({
                      saved: isSaved(site)
                        ? saved.filter((item) => item !== id)
                        : [...saved, id],
                    })
                  }
                >
                  <Bookmark />
                </button>
              </article>
            );
          })}
        </div>
        {!visible.length && (
          <div className="empty">
            {section === SAVED && !query ? <Bookmark /> : <SearchX />}
            <h2>
              {section === SAVED && !query
                ? "No saved sites yet"
                : "No matches"}
            </h2>
            <p>
              {section === SAVED && !query
                ? "Select the bookmark on a site to save it here."
                : "Try a different search or category."}
            </p>
            <button
              onClick={() => {
                setQuery("");
                setSection(ALL);
              }}
            >
              <Compass /> Browse all sites
            </button>
          </div>
        )}
      </main>
      <SamplePreview dialog={dialog} site={preview} />
    </div>
  );
}
