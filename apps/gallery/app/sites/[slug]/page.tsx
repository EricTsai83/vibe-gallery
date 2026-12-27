import type { Viewport } from "next";
import { notFound } from "next/navigation";
import { liveSites } from "../../live-sites";

export const dynamicParams = false;
export const viewport: Viewport = { viewportFit: "cover" };

export function generateStaticParams() {
  return liveSites()
    .filter((site) => site.source)
    .map((site) => ({
      slug: site.href.split("/")[2],
    }));
}

export async function generateMetadata({ params }: PageProps<"/sites/[slug]">) {
  const { slug } = await params;
  const site = liveSites().find((site) => site.href === `/sites/${slug}/`);
  if (!site?.source) notFound();
  return { title: site.name + " · Vibe Gallery" };
}

// The shared layout keeps the outgoing frame mounted across slug changes.
export default function StaticWork() {
  return null;
}
