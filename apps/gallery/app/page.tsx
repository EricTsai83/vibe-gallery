import type { Metadata } from "next";
import { liveSites } from "./live-sites";
import Dashboard from "./dashboard";

export const metadata: Metadata = {
  title: "Vibe Gallery",
  description:
    "Explore a curated collection of interactive websites made with AI. Search, save and compare your favorites.",
  icons: { icon: "/gallery/mark.svg" },
};

export default function Gallery() {
  return <Dashboard sites={liveSites()} />;
}
