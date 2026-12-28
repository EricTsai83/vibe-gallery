import type { Metadata } from "next";
import Home from "@vibe-gallery/in-motion";

export const metadata: Metadata = {
  title: "Between Worlds · Vibe Gallery",
  description:
    "Follow a trail of light across a moonlit lake, through a neon city and into a forest in this interactive story.",
};

export default function Page() {
  return <Home assetBase="/in-motion/" />;
}
