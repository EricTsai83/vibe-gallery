import "./compare.css";
import { liveSites } from "../live-sites";
import Pair from "./pair";
import { Suspense } from "react";

export const metadata = { title: "Compare · Vibe Gallery" };

export default function Compare() {
  return (
    <Suspense>
      <Pair
        sites={liveSites().map(
          ({ name, href, stack, tests, source, cover, cue, detail }) => ({
            name,
            href,
            stack,
            tests,
            source,
            cover,
            cue,
            detail,
          }),
        )}
      />
    </Suspense>
  );
}
