export type Site = {
  name: string;
  category: string;
  cover?: string;
  keywords?: string;
  href?: string;
  accession?: string;
  caption?: string;
  reading?: string;
};

// A site without a URL is a preview only. Samples never enter the live work list.
export const samples: Site[] = [
  [
    "Noma",
    "E-commerce",
    "noma",
    "quiet living furniture interior chair shop 傢俱 家具",
    "S-001",
    "Slanting light traces the curve of a chair.",
    "The tail of the Q curls toward the olive chair. Follow that curve across the seat and down to the shadow on the floor. The small green Shop button brings the eye back to the left.",
  ],
  [
    "Yuki Mori",
    "Portfolio",
    "yuki-mori",
    "Tokyo rabbit illustrator drawing yellow illustration 插畫",
    "S-002",
    "A rabbit races the tip of a pencil.",
    "Three quick strokes behind the backpack give the rabbit its speed. The red underline beneath the name catches the same angle, carrying the movement all the way across the page.",
  ],
  [
    "Highland",
    "Editorial",
    "highland",
    "hiking travel outdoors journal mountains 旅行 登山 雜誌",
    "S-003",
    "A lone hiker gives the peaks their scale.",
    "Start at the arrow at the foot of the page. The path leads past the hiker, over the ridge and into the mist. The white letters above the mountains take on the light of the clouds.",
  ],
  [
    "Orbit",
    "Tools",
    "orbit",
    "dashboard analytics finance chart SaaS 儀表板",
    "S-004",
    "A thread of violet links the charts.",
    "Trace the violet line from the lower left to the ring on the right. The change from a rising curve to a closed circle marks a change in the question, from how much the portfolio grew to what it holds.",
  ],
  [
    "Poppiq",
    "E-commerce",
    "poppiq",
    "drinks shop fizzy soda strawberry pink 飲料",
    "S-005",
    "Red letters float like bubbles above the cans.",
    "Look at the tilt of the two cans. They lean apart just enough to let the red lettering dip between them. Small bubbles pick up the round shapes of the fruit and the dots above the letters.",
  ],
  [
    "Mae Lee",
    "Portfolio",
    "mae-lee",
    "photography fashion portrait black white 攝影",
    "S-006",
    "Her gaze extends beyond the frame.",
    "A few strands of hair drift across the sitter’s face. Below, the straight strokes of the name hold the lower edge of the photograph steady. Notice how the white letters meet the dark collar.",
  ],
  [
    "Kado",
    "Studio",
    "kado",
    "architecture Tokyo house concrete 建築",
    "S-007",
    "Leaf shadows soften the edges of concrete.",
    "The roof draws a long diagonal through the garden. A single round lamp interrupts the straight lines of the façade, echoing the last letter of the name above it.",
  ],
  [
    "Little Planet",
    "Experimental",
    "little-planet",
    "3D island world interactive game 互動",
    "S-008",
    "A windmill crowns a floating island.",
    "The sheep, the clouds and the letters share the same soft edges. Follow the waterfall below the rocks to see where the island ends and the open sky begins.",
  ],
  [
    "Crema",
    "Editorial",
    "crema",
    "coffee magazine culture print 咖啡 雜誌",
    "S-009",
    "The masthead echoes the brown of the coffee.",
    "The dark curve inside the cup repeats the brown of the masthead. At the right edge, a narrow column pairs a street photograph with an issue number, like a page from the magazine itself.",
  ],
].map(([name, category, slug, keywords, accession, caption, reading]) => ({
  name,
  category,
  keywords,
  accession,
  caption,
  reading,
  cover: `/gallery/samples/${slug}.webp`,
}));

export type LiveSite = Site & { href: string; source?: string };
type Details = Partial<Omit<Site, "href">> & { slug?: string };

const nativeSites: LiveSite[] = [
  {
    name: "In Motion",
    accession: "VG-001",
    caption: "A single boat crosses a path of moonlight.",
    reading:
      "Follow the warm light at the bow. Against the deep blue, it draws the eye from the moon to the water. Tap the surface to scatter the reflection. Then switch scenes and notice how the same words take on a different mood.",
    category: "Portfolio",
    keywords:
      "Eric Tsai interactive animation canvas ink wash tech fantasy 互動 動畫 月色 小舟",
    cover: "/gallery/in-motion.webp",
    href: "/sites/in-motion/",
  },
  {
    name: "Phase Shift",
    accession: "VG-002",
    caption: "Waves of violet light rise with each chord.",
    reading:
      "Where two rows of light meet, a white thread appears. Press play and slowly raise the Depth slider. Listen for the tremor in the sustained note as the waves grow taller. One control shapes both the sound and the image.",
    category: "Experimental",
    keywords: "synthesizer generative audio music particles 音樂 和弦 波峰",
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

// These category aliases are indexed for search only.
const categoryAliases: Record<string, string> = {
  Portfolio: "作品集",
  Studio: "工作室",
  "E-commerce": "電商",
  Experimental: "實驗",
  Editorial: "刊物",
  Tools: "工具",
};

export function matches(site: Site, query: string) {
  const text = [
    site.name,
    site.category,
    categoryAliases[site.category],
    site.keywords,
    site.accession,
    site.caption,
    site.reading,
  ]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((term) => text.includes(term));
}
