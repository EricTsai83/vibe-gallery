import "./site.css";
import Journey from "./journey";

export type Artwork = { assetBase?: string; artwork?: Record<string, string> };

export default function Home(props: Artwork) {
  return (
    <div className="in-motion">
      <main className="@container mx-auto w-full">
        <Journey {...props}>
          <div className="night-copy pointer-events-none absolute">
            <div className="eyebrow flex items-center">
              <i />
              An interactive story
            </div>
            <h1 className="grid" id="story-title" aria-label="Between Worlds">
              <span aria-hidden="true">Between Worlds</span>
              <span aria-hidden="true">Between Worlds</span>
              <span aria-hidden="true">Between Worlds</span>
            </h1>
          </div>
        </Journey>
      </main>
    </div>
  );
}
