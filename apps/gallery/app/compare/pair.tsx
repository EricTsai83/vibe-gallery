"use client";

import Cover from "../cover";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Bookmark,
  Columns2,
} from "lucide-react";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import WorkFrame from "../work-frame";
import { currentSiteId, usePreferences } from "../gallery-preferences";
import type { LiveSite } from "../catalog";

type Entry = Pick<
  LiveSite,
  "name" | "href" | "stack" | "tests" | "source" | "cover" | "cue" | "detail"
>;

const sideBySide = "(min-width: 761px)";

function subscribeToLayout(notify: () => void) {
  const media = window.matchMedia(sideBySide);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

// Keyed by the work, not its side. Once opened, keep the document alive
// through tab changes, rotation and swaps so its controls retain their state.
function Preview({ site, visible }: { site: Entry; visible: boolean }) {
  const [started, setStarted] = useState(visible);
  if (!started && visible) setStarted(true);
  return started ? (
    <WorkFrame title={site.name} src={site.source ?? site.href} />
  ) : null;
}

export default function Pair({ sites }: { sites: Entry[] }) {
  const params = useSearchParams();
  const wide = useSyncExternalStore(
    subscribeToLayout,
    () => window.matchMedia(sideBySide).matches,
    () => false,
  );
  const { saved, bookmark } = usePreferences();
  const [active, setActive] = useState(0);
  const [details, setDetails] = useState(false);
  // Only allow known local gallery pages as frame sources.
  const leftId = currentSiteId(params.get("left") ?? "");
  const rightId = currentSiteId(params.get("right") ?? "");
  const left = sites.find((site) => site.href === leftId) ?? sites[0];
  const right =
    sites.find((site) => site.href === rightId && site !== left) ??
    sites.find((site) => site !== left)!;
  const pair = [left, right];
  function update(first: Entry, second: Entry) {
    const search = new URLSearchParams({
      left: first.href,
      right: second.href,
    });
    window.history.replaceState(null, "", "?" + search);
  }
  return (
    <main className="gallery-ui ink-compare">
      <header>
        <Link href="/" scroll={false} prefetch={false} aria-label="Back to gallery">
          <ArrowLeft /> Gallery
        </Link>
        <h1>Compare</h1>
        <div>
          <button
            aria-pressed={details}
            title="Compare design, technology and tests"
            aria-label="Details about design, technology and tests"
            onClick={() => setDetails(!details)}
          >
            <Columns2 />
            <span>Details</span>
          </button>
          <button onClick={() => update(right, left)} aria-label="Swap sides">
            <ArrowLeftRight /> Swap
          </button>
        </div>
      </header>
      <div className="pair-tabs" role="group" aria-label="Live preview">
        {pair.map((site, i) => (
          <button
            key={i}
            aria-pressed={active === i}
            aria-label={`Preview ${site.name}`}
            onClick={() => setActive(i)}
          >
            <span>{i === 0 ? "A" : "B"}</span>
            {site.cover && (
              <Cover
                src={site.cover}
                alt=""
                width={42}
                height={28}
              />
            )}
            {site.name}
          </button>
        ))}
      </div>
      {pair.map((site, i) => {
        const marked = saved.includes(site.href);
        return (
          <section
            key={i}
            className="pair-controls"
            data-active={active === i}
            aria-label={site.name}
          >
            <div className="pair-picker">
              <b className="pair-letter" aria-hidden="true">
                {i === 0 ? "A" : "B"}
              </b>
              <div className="pair-switch">
                <span aria-hidden="true">Change {i === 0 ? "A" : "B"}</span>
                <NativeSelect
                  aria-label={
                    i === 0 ? "Change A · First site" : "Change B · Second site"
                  }
                  value={site.href}
                  onChange={(event) => {
                    const selected = sites.find(
                      (s) => s.href === event.target.value,
                    )!;
                    setActive(i);
                    if (selected === pair[1 - i]) update(right, left);
                    else if (i === 0) update(selected, right);
                    else update(left, selected);
                  }}
                >
                  {sites.map((s) => (
                    <NativeSelectOption key={s.href} value={s.href}>
                      {s.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
              <button
                aria-label={`Save ${site.name}`}
                title={marked ? "Remove from saved" : "Save site"}
                aria-pressed={marked}
                onClick={() => bookmark(site.href, !marked)}
              >
                <Bookmark fill={marked ? "currentColor" : "none"} />
                <span>{marked ? "Saved" : "Save"}</span>
              </button>
              <Link
                href={site.href}
                aria-label={`Open ${site.name}`}
                title={`Open ${site.name}`}
                prefetch={false}
              >
                <span>Visit site</span> <ArrowRight />
              </Link>
              {!details && site.cue && <p className="pair-cue">{site.cue}</p>}
            </div>
          </section>
        );
      })}
      {details && (
        <div className="pair-details">
          <div className="detail-heading">
            <h2>Design &amp; technology</h2>
            <span>
              <strong>Bold</strong> means only one site uses it.
            </span>
          </div>
          {pair.map((site, i) => {
            const letter = i === 0 ? "A" : "B";
            function tools(group: "stack" | "tests") {
              const names = site[group] ?? [];
              return names.map((name, j) => (
                <span key={name}>
                  {pair[1 - i][group]?.includes(name) ? (
                    name
                  ) : (
                    <strong>{name}</strong>
                  )}
                  {j < names.length - 1 && "\u00a0· "}
                </span>
              ));
            }
            return (
              <section
                key={site.href}
                aria-label={letter + " details for " + site.name}
                className="pair-tech"
              >
                <h3>
                  <b>{letter}</b>
                  {site.name}
                </h3>
                <p>{site.detail}</p>
                <div>
                  <h4>Built with</h4>
                  {tools("stack")}
                </div>
                <div>
                  <h4>Tested with</h4>
                  {tools("tests")}
                </div>
              </section>
            );
          })}
          <button onClick={() => setDetails(false)}>
            Back to live preview
          </button>
        </div>
      )}
      {/* Keep the frame DOM order stable when swapping so interactions survive. */}
      {sites
        .filter((site) => pair.includes(site))
        .map((site) => (
          <div
            className="pair-work"
            key={site.href}
            data-side={site === left ? "left" : "right"}
            data-active={site === pair[active]}
          >
            <Preview
              site={site}
              visible={wide || (!details && site === pair[active])}
            />
          </div>
        ))}
    </main>
  );
}
