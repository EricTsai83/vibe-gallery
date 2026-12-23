export type Site = {
  name: string;
  category: string;
  cover?: string;
  keywords?: string;
  href?: string;
};

// A site without a URL is a preview only. Samples never enter the live work list.
export const samples: Site[] = [
  [
    "Noma",
    "E-commerce",
    "noma",
    "quiet living furniture interior chair shop 傢俱 家具 電商",
  ],
  [
    "Yuki Mori",
    "Portfolio",
    "yuki-mori",
    "Tokyo rabbit illustrator drawing yellow illustration 插畫 作品集",
  ],
  [
    "Highland",
    "Editorial",
    "highland",
    "hiking travel outdoors journal mountains 旅行 登山 雜誌",
  ],
  [
    "Orbit",
    "Tools",
    "orbit",
    "dashboard analytics finance chart SaaS 儀表板 工具",
  ],
  [
    "Poppiq",
    "E-commerce",
    "poppiq",
    "drinks shop fizzy soda strawberry pink 飲料 電商",
  ],
  [
    "Mae Lee",
    "Portfolio",
    "mae-lee",
    "photography fashion portrait black white 攝影 作品集",
  ],
  ["Kado", "Studio", "kado", "architecture Tokyo house concrete 建築 工作室"],
  [
    "Little Planet",
    "Experimental",
    "little-planet",
    "3D island world interactive game 互動 實驗",
  ],
  ["Crema", "Editorial", "crema", "coffee magazine culture print 咖啡 雜誌"],
].map(([name, category, slug, keywords]) => ({
  name,
  category,
  keywords,
  cover: `/gallery/samples/${slug}.webp`,
}));

export type LiveSite = Site & { href: string; source?: string };
type Details = Partial<
  Pick<Site, "category" | "cover" | "keywords" | "name">
> & { slug?: string };

const nativeSites: LiveSite[] = [
  {
    name: "In Motion",
    category: "Portfolio",
    keywords:
      "Eric Tsai interactive animation canvas ink wash tech fantasy 互動 動畫 作品集",
    cover: "/gallery/in-motion.webp",
    href: "/sites/in-motion/",
  },
  {
    name: "Phase Shift",
    category: "Experimental",
    keywords: "synthesizer generative audio music particles 音樂 實驗",
    cover: "/gallery/phase-shift.jpg",
    href: "/sites/phase-shift/",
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
  return sites;
}

export function siteId(site: Site) {
  return site.href ?? `sample:${site.name}`;
}

export function matches(site: Site, query: string) {
  const text = [site.name, site.category, site.keywords]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((term) => text.includes(term));
}
