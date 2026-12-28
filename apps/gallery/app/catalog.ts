export type Site = {
  name: string;
  category: string;
  cover?: string;
  themeColor?: string;
  keywords?: string;
  href?: string;
  source?: string;
  accession?: string;
  format?: string;
  detail?: string;
  cue?: string;
  caption?: string;
  reading?: string;
  stack?: string[];
  tests?: string[];
};

// A site without a URL is a preview only. Samples never enter the live work list.
export const samples: Site[] = [];

export type LiveSite = Site & { href: string };
type Details = Partial<Omit<Site, "href" | "source">> & { slug?: string };

// Stable routes keep the featured order independent of titles and catalogue IDs.
const featured = new Map([
  ["/sites/between-worlds/", 0],
  ["/sites/badass/", 1],
  ["/sites/mae-lee/", 2],
]);

export function isFeatured(site: Site) {
  return !!site.href && featured.has(site.href);
}

export function byName(a: Site, b: Site) {
  return a.name.localeCompare(b.name, "en", {
    sensitivity: "base",
    numeric: true,
  });
}

const nativeSites: LiveSite[] = [
  {
    name: "Between Worlds",
    themeColor: "#070f1c",
    stack: ["React", "Vite", "TypeScript", "Tailwind CSS", "Canvas 2D"],
    tests: ["Node.js test runner", "Playwright"],
    accession: "VG-001",
    format: "Light trail",
    cue: "Click or tap the lake to make ripples.",
    detail:
      "A single trail of light connects three scenes, even as the palette shifts from ink blue to neon.",
    caption: "Follow a trail of light from a moonlit lake to a forest.",
    reading:
      "Watch the lantern’s reflection ripple in the moonlight. In the city, the same light traces the runner’s path. Follow it into the forest to find a white stag. Click or tap the water, street or trail as the story plays.",
    category: "Animation",
    keywords:
      "In Motion interactive story canvas ink wash tech fantasy 互動 故事 月色 小舟 水墨 霓虹 白鹿",
    cover: "/gallery/in-motion.webp",
    href: "/sites/between-worlds/",
  },
];

export function collection(
  works: [string, string, string][],
  details: Partial<Record<string, Details>> = {},
): LiveSite[] {
  const sites = [...nativeSites];
  const paths = new Set(sites.map((site) => site.href));
  for (const [name, category, source] of works) {
    const { slug, ...overrides } = details[source] ?? {};
    // Use a stable path for unconfigured names and distinguish
    // an HTML file from a folder with the same basename.
    const id =
      slug ??
      (source.endsWith("/index.html") ? "dir-" : "file-") +
        Buffer.from(name).toString("base64url");
    const href = `/sites/${id}/`;
    if (!/^[a-zA-Z0-9_-]+$/.test(id) || paths.has(href)) {
      throw new Error(
        `Invalid or duplicate gallery path for ${source}: ${href}`,
      );
    }
    paths.add(href);
    sites.push({ name, category, ...overrides, href, source });
  }
  // The full-screen tour follows the homepage, then wraps back to the first pick.
  return sites.sort((a, b) => {
    const first = featured.get(a.href) ?? featured.size;
    const second = featured.get(b.href) ?? featured.size;
    return first - second || byName(a, b);
  });
}

export function siteId(site: Site) {
  return site.href ?? `sample:${site.name}`;
}

// These category aliases are indexed for search only.
const categoryAliases: Record<string, string> = {
  Animation: "動畫",
  Portfolio: "作品集",
  Studio: "工作室",
  "E-commerce": "電商",
  Experimental: "實驗",
  Editorial: "刊物",
  Games: "遊戲",
  Tools: "工具",
};

export function matches(site: Site, query: string) {
  const text = [
    site.name,
    site.category,
    categoryAliases[site.category],
    site.keywords,
    site.accession,
    site.format,
    site.detail,
    site.cue,
    site.caption,
    site.reading,
    site.stack?.join(" "),
    site.tests?.join(" "),
  ]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((term) => text.includes(term));
}
