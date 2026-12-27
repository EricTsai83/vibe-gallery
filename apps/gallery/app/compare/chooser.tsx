"use client";

import "./chooser.css";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Columns2, X } from "lucide-react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import type { Site } from "../catalog";

export default function Chooser({
  sites,
  visible,
  fromDetails,
}: {
  sites: Site[];
  visible: Site[];
  fromDetails?: boolean;
}) {
  const [chosen, setChosen] = useState<Site[]>([]);
  const [first, second] = chosen;
  const full = chosen.length === 2;
  function toggle(site: Site) {
    setChosen(
      chosen.includes(site)
        ? chosen.filter((s) => s !== site)
        : full
          ? [site, second]
          : [...chosen, site],
    );
  }
  // Keep matches together, with the remaining works available for a second pick.
  const choices = [
    ...visible,
    ...sites.filter((site) => !visible.includes(site)),
  ].filter((site) => site.href);
  return (
    <Dialog
      onOpenChange={(open) => {
        if (open)
          setChosen(visible.length === 1 && visible[0].href ? visible : []);
      }}
    >
      <DialogTrigger
        className="compare-link"
        aria-label={
          fromDetails
            ? `Compare ${visible[0].name} with another site`
            : "Compare sites"
        }
      >
        <Columns2 size={17} /> Compare
      </DialogTrigger>
      <DialogContent className="gallery-ui chooser" showCloseButton={false}>
        <div className="exhibit-head">
          <DialogTitle>
            Compare sites{" "}
            <small aria-hidden="true">{choices.length} available</small>
          </DialogTitle>
          <DialogClose aria-label="Close comparison picker">
            <X />
          </DialogClose>
        </div>
        <DialogDescription aria-live="polite">
          {full
            ? `Next pick replaces A (${first.name}).`
            : first
              ? "Choose a site for B."
              : "Choose two sites to explore together."}
        </DialogDescription>
        <div className="choices">
          {choices.map((site) => {
            const selected = chosen.includes(site);
            return (
              <button
                key={site.href}
                aria-label={site.name}
                aria-pressed={selected}
                onClick={() => toggle(site)}
              >
                {site.cover && (
                  <Image
                    src={site.cover}
                    unoptimized
                    alt=""
                    width={84}
                    height={56}
                  />
                )}
                <span>
                  {site.name}
                  <small>{site.format ?? site.category}</small>
                </span>
                <span className="choice-check">
                  {selected && (first === site ? "A" : "B")}
                </span>
              </button>
            );
          })}
        </div>
        <div className="chosen">
          {chosen.map((site) => (
            <button
              key={site.href}
              aria-label={`Remove ${site.name}`}
              onClick={() => toggle(site)}
            >
              {site.cover ? (
                <Image
                  src={site.cover}
                  unoptimized
                  alt={site.name}
                  width={60}
                  height={40}
                />
              ) : (
                site.name
              )}
              <X size={14} />
            </button>
          ))}
          <span>{chosen.length} / 2</span>
          {first?.href && second?.href ? (
            <Link
              className="enter-work"
              href={`/compare/?${new URLSearchParams({ left: first.href, right: second.href })}`}
              prefetch={false}
            >
              Compare <ArrowRight size={16} />
            </Link>
          ) : (
            <button disabled>
              Compare <ArrowRight size={16} />
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
