"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, ArrowLeftRight } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";

import type { LiveSite } from "../catalog";

type Entry = Pick<LiveSite, "name" | "href" | "stack" | "tests" | "source">;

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
    <main className="gallery-ui ink-compare grid grid-cols-1 grid-rows-[auto_repeat(2,minmax(460px,72svh))] gap-3 bg-muted px-2 pb-2.5 min-[761px]:h-dvh min-[761px]:grid-cols-2 min-[761px]:grid-rows-[auto_minmax(0,1fr)] min-[761px]:px-3.5 min-[761px]:pb-3.5">
      <header className="sticky top-0 z-10 col-span-full flex items-center justify-between bg-muted py-2.5 min-[761px]:static min-[761px]:pt-3.5 min-[761px]:pb-0.5">
        <Link
          className={cn(
            buttonVariants({ variant: "ghost" }),
            "font-semibold hover:text-primary",
          )}
          href="/"
          aria-label="Back to gallery"
        >
          <ArrowLeft /> Back
        </Link>
        <h1 className="text-lg font-medium tracking-wide sm:text-2xl">
          Compare
        </h1>
        <Button
          variant="ghost"
          className="font-semibold hover:text-primary"
          onClick={() => update(right, left)}
          aria-label="Swap sides"
        >
          <ArrowLeftRight /> Swap
        </Button>
      </header>
      {pair.map((site, i) => (
        <Card
          key={site.href}
          className="grid grid-rows-[auto_auto_minmax(0,1fr)] gap-0 p-0"
        >
          <div className="flex items-center justify-between border-b px-2 py-1.5">
            <NativeSelect
              className="min-w-0 max-w-[84%] [&>select]:truncate [&>select]:border-0 [&>select]:font-semibold"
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
                <NativeSelectOption key={s.href} value={s.href}>
                  {s.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <Link
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon" }),
                "hover:text-primary",
              )}
              href={site.href}
              aria-label={`Open ${site.name}`}
              prefetch={false}
            >
              <ArrowUpRight />
            </Link>
          </div>
          <div className="px-4 py-2 text-xs leading-relaxed">
            {site.stack?.join(" · ")}
            {site.tests && (
              <div className="text-muted-foreground">
                Tested with {site.tests.join(" · ")}
              </div>
            )}
          </div>
          <iframe
            className="size-full"
            title={site.name}
            src={site.source ?? site.href}
          />
        </Card>
      ))}
    </main>
  );
}
