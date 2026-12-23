import "./site.css";
import Journey from "./journey";
import SelectedWork from "./selected-work";
import type { Project } from "./works";

export default function Home({ works = [] }: { works?: Project[] }) {
  return (
    <div className="in-motion">
      <main className="@container mx-auto w-full">
        <Journey>
          <nav className="absolute flex items-center">
            <a
              className="flex min-h-10 items-center gap-1"
              href="https://ericts.com"
            >
              Blog
            </a>
            <a
              className="flex min-h-10 items-center gap-1"
              href="https://ericts-techblog.vercel.app"
            >
              Tech blog
            </a>
            <a
              className="flex min-h-10 items-center gap-1"
              href="https://github.com/EricTsai83"
            >
              GitHub
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 18 18 6M6 6h12v12" />
              </svg>
            </a>
          </nav>
          <div className="night-copy pointer-events-none absolute">
            <div className="eyebrow flex items-center">
              <i />
              Taipei, Taiwan
            </div>
            <h1 className="grid whitespace-nowrap" aria-label="Eric Tsai">
              <span aria-hidden="true">Eric Tsai</span>
              <span aria-hidden="true">Eric Tsai</span>
              <span aria-hidden="true">Eric Tsai</span>
            </h1>
            <p>
              Full-stack developer building
              <br />
              web apps and AI tools.
            </p>
          </div>
          <SelectedWork works={works} />
        </Journey>
      </main>
    </div>
  );
}
