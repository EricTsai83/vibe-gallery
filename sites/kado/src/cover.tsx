import { ArrowUpRight } from "lucide-react";

const sections = [
  ["Projects", "作品一覧"],
  ["Studio", "事務所"],
  ["Approach", "設計手法"],
  ["Journal", "設計日誌"],
  ["Contact", "ご相談"],
];

const edition = new URLSearchParams(location.search).get("edition");
const layout = edition === "print" || edition === "shade" ? edition : "engawa";

export default function Cover({
  project,
  open,
}: {
  project: { name: string; place: string; year: number };
  open: () => void;
}) {
  return (
    <header className={"cover " + layout}>
      <div className="masthead">
        <a href="#" className="identity">
          <svg
            viewBox="0 0 32 32"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          >
            <path d="M2 30V2h28v28H14V14h8v8H8V8h16v22" />
          </svg>
          カド建築設計事務所
        </a>
        <h1>
          <svg viewBox="0 0 740 124" role="img" aria-label="カド">
            <g fill="currentColor">
              <path d="M0 2H20V63L117 2H155L56 63L154 122H116L38 75L20 87V122H0Z" />
              <path
                fillRule="evenodd"
                d="M126 122L221 2H248L344 122H318L294 92H175L151 122ZM190 74H280L235 17Z"
              />
              <path
                fillRule="evenodd"
                d="M348 2H453C566 2 566 122 453 122H348ZM369 19V105H452C537 105 537 19 452 19Z"
              />
              <path
                fillRule="evenodd"
                d="M642 0C709 0 740 21 740 62S709 124 642 124 544 103 544 62 575 0 642 0ZM642 17C589 17 565 32 565 62S589 107 642 107 719 92 719 62 695 17 642 17Z"
              />
            </g>
          </svg>
        </h1>
        <nav aria-label="サイト内案内">
          {sections.map(([id, title]) => (
            <a key={id} href={"#" + id}>
              <span>{title}</span>
            </a>
          ))}
        </nav>
      </div>
      <button
        className="feature"
        aria-label={project.name + "を見る"}
        onClick={open}
      >
        {layout === "print" ? (
          <img className="house" src="./hero.webp" fetchPriority="high" alt="" />
        ) : (
          <picture>
            <source
              media={
                layout === "shade"
                  ? "(max-aspect-ratio: 6/5)"
                  : "(max-width: 760px)"
              }
              srcSet="./engawa-portrait-828.webp 828w, ./engawa-portrait.webp 1122w"
              sizes="100vw"
            />
            <img className="house" src="./engawa.webp" fetchPriority="high" alt="" />
          </picture>
        )}
        <span className="legend">
          <span className="work-title">{project.name}</span>
          <span className="location">
            {project.place}　{project.year}年竣工
          </span>
          <ArrowUpRight aria-hidden="true" />
        </span>
      </button>
    </header>
  );
}
