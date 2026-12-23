import type { Metadata } from "next";
import { liveSites } from "./live-sites";
import Dashboard from "./dashboard";
import "./gallery.css";

export const metadata: Metadata = {
  title: "Vibe Gallery — Interactive websites",
  description:
    "Browse and search a collection of interactive websites built with AI.",
  icons: { icon: "/gallery/mark.svg" },
};

export default function Gallery() {
  return <Dashboard sites={liveSites()} />;
}
