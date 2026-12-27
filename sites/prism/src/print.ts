import { shadeOrb } from "./orb.ts";

export const rarities = ["SSR", "UR"] as const;

export const cards = [
  {
    id: "hisoka",
    name: "Hisoka",
    series: "HUNTER × HUNTER",
    rarity: rarities[0],
    accent: "#ff256e",
    symbol: "spade",
  },
  {
    id: "hisoka-heart",
    name: "Hisoka",
    series: "HUNTER × HUNTER",
    rarity: rarities[1],
    accent: "#36ccff",
    symbol: "heart",
  },
  {
    id: "frieza-ruin",
    name: "Frieza",
    series: "DRAGON BALL Z",
    rarity: rarities[0],
    accent: "#38eac0",
    symbol: "star",
  },
  {
    id: "frieza-gold",
    name: "Frieza",
    series: "DRAGON BALL SUPER",
    rarity: rarities[1],
    accent: "#ffb52b",
    symbol: "vortex",
  },
] as const;
export type CardSymbol = (typeof cards)[number]["symbol"];
export type ReliefSurface = {
  normals: () => ImageData;
  depth: number;
  shine: number;
};
export type Print = {
  image: HTMLCanvasElement;
  silver: HTMLCanvasElement | null;
  trim?: HTMLCanvasElement;
  relief?: ReliefSurface;
};
export type Card =
  | (typeof cards)[number]
  | {
      id: "custom-front" | "custom-back";
      name: "Custom";
      label: "Back" | "Front";
      accent: string;
      art: Print;
    };
export function cardTitle(card: Card) {
  return "art" in card ? card.label : `${card.name} ${card.rarity}`;
}
export const width = 1060,
  height = 1484;

// Keep drawing coordinates in print pixels, including on a smaller preview.
export function sheet(scale = 1, options?: CanvasRenderingContext2DSettings) {
  const c = document.createElement("canvas");
  c.width = width * scale;
  c.height = height * scale;
  const ctx = c.getContext("2d", options)!;
  ctx.scale(scale, scale);
  return ctx;
}

export function halfPrint(image: HTMLCanvasElement) {
  const ctx = sheet(0.5);
  ctx.drawImage(image, 0, 0);
  return ctx.canvas;
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const size = i % 2 ? r * 0.48 : r;
    ctx.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size);
  }
  ctx.closePath();
  ctx.fill();
}

// Use the same angle and colour spacing on the rim and the raised lettering.
function rainbowFoil(ctx: CanvasRenderingContext2D, top = 0) {
  const foil = ctx.createLinearGradient(0, top, width, top + height * 0.65);
  const spectrum = [
    "#bd97ff",
    "#ff76cd",
    "#ffb37a",
    "#fff6a3",
    "#6affcf",
    "#67eaff",
    "#738cff",
    "#e49fff",
    "#fff8ff",
    "#7defff",
  ];
  for (let i = 0; i <= 30; i++)
    foil.addColorStop(i / 30, spectrum[i % spectrum.length]);
  return foil;
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  trim: CanvasRenderingContext2D,
  frame: "Gold" | "Silver" | "Rainbow",
) {
  const gold = frame === "Gold";
  const iridescent = frame === "Rainbow";
  const metal = ctx.createLinearGradient(0, 0, width, height * 0.4);
  const finish = gold
    ? [
        "#fff4be",
        "#efb340",
        "#fff9d9",
        "#d99121",
        "#ffe692",
        "#fff4c0",
        "#f3b43e",
        "#fff8da",
        "#f3bd4e",
      ]
    : [
        "#f0f8ff",
        "#a7c4df",
        "#fbffff",
        "#7895b9",
        "#e1f2ff",
        "#ffffff",
        "#93afcd",
        "#edf8ff",
        "#bbd8ee",
      ];
  finish.forEach((v, i) => metal.addColorStop(i / (finish.length - 1), v));
  const inset = gold ? "#ffdf83" : "#d0eaff";
  function rim(
    target: CanvasRenderingContext2D,
    inset: number,
    line: number,
    color: string | CanvasGradient,
  ) {
    target.beginPath();
    target.roundRect(
      inset,
      inset,
      width - 2 * inset,
      height - 2 * inset,
      Math.max(58 - inset, 6),
    );
    target.lineWidth = line;
    target.strokeStyle = color;
    target.stroke();
  }
  rim(ctx, 19, 7, "#17111d");
  const border = iridescent ? rainbowFoil(trim) : metal;
  rim(trim, 8, 16, border);
  if (iridescent) {
    rim(trim, 2, 3, "#fffaffbd");
    rim(trim, 14, 3, "#260b667a");
  }
  rim(trim, 24, iridescent ? 5 : 3, iridescent ? border : inset);
  rim(trim, 36, 2, inset + "aa");
  // Engraved corner accents
  for (const x of [0, 1])
    for (const y of [0, 1]) {
      trim.save();
      trim.translate(x * width, y * height);
      trim.scale(x ? -1 : 1, y ? -1 : 1);
      trim.fillStyle = border;
      trim.fill(
        new Path2D("M26 215 V52 L52 26 H214 L153 32 L66 36 L36 66 L32 154 Z"),
      );
      trim.restore();
    }
  return metal;
}

export async function plate(card: Card, retry = 0): Promise<Print> {
  if ("art" in card) return card.art;
  const art = new Image();
  // A fresh URL keeps a retry from rejoining a stalled browser request.
  art.src = `./${card.id}.webp` + (retry ? `?retry=${retry}` : "");
  let timer: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      art.removeAttribute("src");
      reject(new Error("Card loading timed out"));
    }, 10000);
  });
  try {
    await Promise.race([
      timeout,
      Promise.all([
        art.decode(),
        document.fonts.load("160px Anton"),
        document.fonts.load('800 34px "DM Sans Variable"'),
      ]),
    ]);
  } finally {
    window.clearTimeout(timer);
  }
  return drawPlate(card, art, sheet(), sheet());
}

// The build renders the same unlit print for the loading thumbnail.
export function drawPlate(
  card: (typeof cards)[number],
  art: CanvasImageSource,
  ctx: CanvasRenderingContext2D,
  trim: CanvasRenderingContext2D,
): Print {
  const gold = card.rarity === "SSR";
  // Keep the metal mask separate so reflections follow the printed edges.
  ctx.drawImage(art, 0, 0, width, height);
  if (card.symbol === "vortex") shadeOrb(ctx);
  const fade = ctx.createLinearGradient(0, 0, 0, height);
  fade.addColorStop(0, "#05030990");
  fade.addColorStop(0.14, "#0000");
  fade.addColorStop(0.62, "#0000");
  // Keep the galaxy visible above the series line.
  if (card.symbol === "vortex") fade.addColorStop(0.72, "#03020730");
  fade.addColorStop(0.79, "#03020799");
  fade.addColorStop(0.94, "#06030cfa");
  fade.addColorStop(1, "#080611");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
  const metal = drawFrame(ctx, trim, gold ? "Gold" : "Rainbow");
  function badgePosition(target: CanvasRenderingContext2D) {
    target.translate(70, 72);
    target.transform(1, 0, -0.18, 1, 14, 0);
  }
  ctx.save();
  badgePosition(ctx);
  ctx.fillStyle = gold ? metal : "#091426ec";
  ctx.fillRect(0, 0, 140, 85);
  ctx.restore();
  trim.save();
  badgePosition(trim);
  trim.strokeStyle = gold ? "#fff5cf" : metal;
  trim.lineWidth = 3;
  trim.strokeRect(0, 0, 140, 85);
  trim.fillStyle = gold ? "#291401" : metal;
  trim.font = "66px Anton";
  trim.textAlign = "center";
  trim.letterSpacing = card.rarity === "UR" ? "4px" : "1px";
  trim.fillText(card.rarity, 70, 71, 118);
  trim.restore();

  // Anchor the series, name and emblem to the same baseline.
  const baseline = height - 90;
  ctx.fillStyle = card.accent;
  ctx.fillRect(76, baseline - 240, 51, 6);
  ctx.fillStyle = "#fff";
  ctx.font = '800 34px "DM Sans Variable"';
  ctx.letterSpacing = "5px";
  ctx.fillText(card.series, 147, baseline - 225);
  ctx.save();
  ctx.translate(69, baseline);
  ctx.transform(1, 0, -0.175, 1, 0, 0);
  ctx.font = "220px Anton";
  ctx.letterSpacing = "1px";
  const name = card.name.toUpperCase();
  const chrome = ctx.createLinearGradient(0, -188, 0, 0);
  const lettering = gold
    ? [
        "#fff9e1",
        "#ffe08a",
        "#f3b54d",
        "#fff8cf",
        "#a96312",
        "#ffdc75",
        "#fff6ca",
      ]
    : [
        "#ffffff65",
        "#ffffff12",
        "#1b135b21",
        "#ffffff96",
        "#20125465",
        "#31216b0a",
        "#ffffff50",
      ];
  lettering.forEach((v, i) =>
    chrome.addColorStop([0, 0.31, 0.46, 0.52, 0.54, 0.83, 1][i], v),
  );
  ctx.lineJoin = "round";
  ctx.lineWidth = 15;
  ctx.strokeStyle = "#0b0814";
  ctx.strokeText(name, 0, 0, 684);
  ctx.fillStyle = card.accent;
  ctx.fillText(name, 2, 6, 684);
  trim.save();
  trim.setTransform(ctx.getTransform());
  trim.font = ctx.font;
  trim.letterSpacing = ctx.letterSpacing;
  if (!gold) {
    trim.fillStyle = rainbowFoil(trim, -188);
    trim.fillText(name, 0, 0, 684);
  }
  trim.fillStyle = chrome;
  trim.fillText(name, 0, 0, 684);
  trim.restore();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(878, baseline - 96, 105, 0, 2 * Math.PI);
  ctx.fillStyle = "#070512cc";
  ctx.fill();
  // Each print has its own emblem inside the engraved ring.
  trim.save();
  trim.translate(878, baseline - 96);
  trim.strokeStyle = metal;
  trim.beginPath();
  trim.arc(0, 0, 105, 0, 2 * Math.PI);
  trim.lineWidth = 4;
  trim.stroke();
  for (let i = 0; i < 32; i++) {
    trim.rotate(Math.PI / 16);
    trim.beginPath();
    trim.ellipse(0, 0, 96, 72, 0, 0, Math.PI * 2);
    trim.lineWidth = 0.95;
    trim.stroke();
  }
  trim.fillStyle = metal;
  if (card.symbol === "spade") {
    trim.fill(
      new Path2D(
        "M0 -62 C-15 -36 -55 -21 -55 8 C-55 38 -21 45 -6 25 Q-6 43 -24 56 H24 Q6 43 6 25 C21 45 55 38 55 8 C55 -21 15 -36 0 -62Z",
      ),
    );
  } else if (card.symbol === "heart") {
    // The two lobes put the filled centre 10 px above the bounding-box centre.
    trim.translate(0, 10);
    trim.fill(
      new Path2D(
        "M0 54 C-10 40 -60 9 -60 -22 C-60 -57 -18 -65 0 -35 C18 -65 60 -57 60 -22 C60 9 10 40 0 54Z",
      ),
    );
  } else if (card.symbol === "vortex") {
    const spiral = new Path2D(
      "M0 -64 C43 -56 60 -16 25 12 C32 -15 23 -43 0 -64Z",
    );
    for (let i = 0; i < 5; i++) {
      trim.fill(spiral);
      trim.rotate((2 * Math.PI) / 5);
    }
    trim.beginPath();
    trim.arc(0, 0, 15, 0, 2 * Math.PI);
    trim.fill();
  } else {
    star(trim, 0, 0, 64);
    trim.rotate(-0.43);
    trim.lineWidth = 4;
    trim.beginPath();
    trim.ellipse(0, 0, 71, 20, 0, 0, Math.PI * 2);
    trim.stroke();
  }
  trim.restore();
  ctx.drawImage(trim.canvas, 0, 0);
  return {
    image: ctx.canvas,
    silver: gold ? null : trim.canvas,
    trim: trim.canvas,
  };
}
