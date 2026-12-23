"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, ArrowLeftRight } from "lucide-react";
import styles from "./pair.module.css";

type Entry = { name: string; href: string };

export default function Pair({ sites }: { sites: Entry[] }) {
  const params = useSearchParams();
  // Only allow known local gallery pages as frame sources.
  const left =
    sites.find((site) => site.href === params.get("left")) ?? sites[0];
  const right =
    sites.find((site) => site.href === params.get("right") && site !== left) ??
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
    <main className={styles.compare}>
      <header>
        <Link href="/" aria-label="Back to gallery">
          <ArrowLeft /> Gallery
        </Link>
        <h1>Compare</h1>
        <button onClick={() => update(right, left)} aria-label="Swap sides">
          <ArrowLeftRight /> Swap
        </button>
      </header>
      {pair.map((site, i) => (
        <section key={site.href}>
          <div>
            <select
              aria-label={i === 0 ? "First site" : "Second site"}
              value={site.href}
              onChange={(event) => {
                const selected = sites.find(
                  (s) => s.href === event.target.value,
                )!;
                if (selected === pair[1 - i]) update(right, left);
                else if (i === 0) update(selected, right);
                else update(left, selected);
              }}
            >
              {sites.map((s) => (
                <option key={s.href} value={s.href}>
                  {s.name}
                </option>
              ))}
            </select>
            <Link
              href={site.href}
              aria-label={`Open ${site.name}`}
              prefetch={false}
            >
              <ArrowUpRight />
            </Link>
          </div>
          <iframe title={site.name} src={site.href} />
        </section>
      ))}
    </main>
  );
}
