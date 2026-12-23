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
import styles from "./switcher.module.css";

type Entry = { name: string; href: string };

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
      className={styles.dock}
      data-collapsed={collapsed ?? "auto"}
      aria-label="Gallery navigation"
    >
      <button
        className={styles.expand}
        aria-label="Show gallery controls"
        title="Show gallery controls"
        onClick={() => setCollapsed(false)}
      >
        <PanelsTopLeft />
      </button>
      <div className={styles.controls}>
        <Link href="/" aria-label="Back to gallery" title="Back to gallery">
          <LayoutGrid />
        </Link>
        <Link
          prefetch={false}
          href={previous.href}
          aria-label={`Previous site: ${previous.name}`}
          title={previous.name}
        >
          <ChevronLeft />
        </Link>
        <div className={styles.entries}>
          {sites.map((site, i) => (
            <Link
              key={site.href}
              href={site.href}
              prefetch={false}
              title={site.name}
              aria-label={site.name}
              aria-current={i === index ? "page" : undefined}
            >
              {i + 1}
            </Link>
          ))}
        </div>
        <Link
          prefetch={false}
          href={next.href}
          aria-label={`Next site: ${next.name}`}
          title={next.name}
        >
          <ChevronRight />
        </Link>
        <button
          aria-label="Hide gallery controls"
          title="Hide gallery controls"
          onClick={() => setCollapsed(true)}
        >
          <PanelRightClose />
        </button>
      </div>
    </nav>
  );
}
