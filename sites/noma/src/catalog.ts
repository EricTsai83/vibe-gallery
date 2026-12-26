import type { Model } from "./orbit";

export type Piece = {
  id: string;
  image: string;
  name: string;
  category: string;
  price: number;
  size: string;
  detail: string;
  material: string;
  texture: "wool" | "linen" | "oak" | "paper";
  model?: Model;
};

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
});
export const price = currency.format;

const moss: Piece = {
  id: "moss",
  image: "./0.webp",
  name: "Moss lounge chair",
  model: "chair",
  material: "Wool bouclé",
  texture: "wool",
  price: 1280,
  category: "Seating",
  detail:
    "Olive wool bouclé over a kiln-dried beech frame. The wide seat curls gently around you.",
  size: "92 × 84 × 71",
};

const oval: Piece = {
  id: "oval",
  image: "./1.webp",
  name: "Oval coffee table",
  model: "table",
  material: "White oak",
  texture: "oak",
  price: 740,
  category: "Tables",
  detail:
    "A solid white oak top and two turned legs. Finished by hand with a clear hard wax oil.",
  size: "118 × 58 × 32",
};

const cloud: Piece = {
  id: "cloud",
  image: "./2.webp",
  name: "Cloud floor lamp",
  model: "lamp",
  material: "Mulberry paper",
  texture: "paper",
  price: 360,
  category: "Lighting",
  detail:
    "Layers of mulberry paper soften the light around a slender bamboo spine.",
  size: "42 × 42 × 128",
};

const dune: Piece = {
  id: "dune",
  image: "./3.webp",
  name: "Dune sofa",
  model: "sofa",
  material: "Oatmeal linen",
  texture: "linen",
  price: 2450,
  category: "Seating",
  detail:
    "Two deep cushions in a removable oatmeal linen cover, raised on short oak feet.",
  size: "184 × 88 × 76",
};

// Collection order is independent of the room silhouettes and studio photos.
export const pieces: Piece[] = [moss, oval, cloud, dune];
export const categories = ["All", ...new Set(pieces.map((p) => p.category))];
export const roomPieces = [moss, oval, cloud, dune];

export const studies = [
  {
    texture: "linen",
    piece: dune,
    note: "Our upholsterers follow the curve of each arm with a single seam. The linen softens with every wash.",
  },
  {
    texture: "wool",
    piece: moss,
    note: "Tiny loops of olive wool catch the light. We wrap them around a low, curved seat you can sink into.",
  },
  {
    texture: "oak",
    piece: oval,
    note: "Our joiners round the edge by hand, then rub in a clear wax oil that brings out the grain of the oak.",
  },
];
