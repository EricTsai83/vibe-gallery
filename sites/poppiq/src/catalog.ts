export const bloodOrange = {
  name: "Blood Orange",
  price: 18,
  image: "./1.webp",
  description: "A ruby citrus kick with a bittersweet finish.",
} as const;

export const flavors = [
  {
    name: "Strawberry",
    price: 18,
    image: "./0.webp",
    description: "A soft, jammy burst of summer berries.",
  },
  bloodOrange,
  {
    name: "Lime",
    price: 18,
    image: "./2.webp",
    description: "Bright green zest with a clean sour snap.",
  },
  {
    name: "Grape",
    price: 18,
    image: "./3.webp",
    description: "Juicy purple grapes and a gentle fizz.",
  },
] as const;

export type Flavor = (typeof flavors)[number];

export const stockists = [
  ["Brooklyn", "Corner Grocer · 11 Wythe Lane"],
  ["Austin", "Peach Market · 52 Rio Walk"],
  ["Portland", "Good Day · 71 Fir Street"],
] as const;
