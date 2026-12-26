import { Moon, Sun, Sunrise } from "lucide-react";

export const location = "Trastevere, Rome";
export const hours = "Daily, 8 am – 11 pm";

export const scenes = [
  {
    name: "Morning",
    alt: "A red scooter parked beside the sunny terrace in Trastevere",
    image: "./morning.webp",
    icon: Sunrise,
    pairing: "Cornetto al burro & cappuccino",
  },
  {
    name: "Afternoon",
    alt: "A cyclist in a red scarf passing the trattoria at lunchtime",
    image: "./afternoon.webp",
    icon: Sun,
    pairing: "Cacio e pepe & a glass of Frascati",
  },
  {
    name: "Evening",
    alt: "Diners under glowing string lights with the dome of Rome in the distance",
    image: "./evening.webp",
    icon: Moon,
    pairing: "Saltimbocca alla romana & Chianti",
  },
] as const;

export type Scene = (typeof scenes)[number];

export const menu = [
  {
    name: "Colazione",
    items: [
      ["Cornetto al burro", "2"],
      ["Maritozzo con panna", "4"],
      ["Cappuccino", "3"],
    ],
  },
  {
    name: "Antipasti",
    items: [
      ["Bruschetta al pomodoro", "7"],
      ["Carciofi alla romana", "9"],
    ],
  },
  {
    name: "Primi & secondi",
    items: [
      ["Tonnarelli cacio e pepe", "14"],
      ["Rigatoni all’amatriciana", "15"],
      ["Saltimbocca alla romana", "21"],
    ],
  },
  {
    name: "Dolci",
    items: [
      ["Lemon ricotta cake", "6"],
      ["Tiramisù", "7"],
    ],
  },
  {
    name: "Al calice",
    items: [
      ["Frascati", "5"],
      ["Chianti", "6"],
    ],
  },
] as const;

export const filters = ["All stories", "Culture", "Recipes"] as const;
export type Filter = (typeof filters)[number];

export type Story = {
  title: string;
  category: Exclude<Filter, "All stories">;
  summary: string;
  image: string;
  paragraphs: string[];
};

export const stories: Story[] = [
  {
    title: "Market mornings",
    category: "Culture",
    summary: "The first tomatoes of summer",
    image: "./market-mornings.webp",
    paragraphs: [
      "At seven, the market stalls in Piazza San Cosimato are still going up. Rosa hands us a tomato over the top of a stack of wooden crates. She has already cut it in two.",
      "We eat it standing there, juice running down our wrists. By noon the rest of the crate is on the terrace, piled onto slices of grilled bread rubbed with garlic.",
    ],
  },
  {
    title: "Cacio e pepe",
    category: "Recipes",
    summary: "Pecorino, pepper and a little patience",
    image: "./cacio-e-pepe.webp",
    paragraphs: [
      "For two, cook 200 g of spaghetti in lightly salted water. Toast a teaspoon of cracked black pepper in a wide pan until fragrant. Ladle in a splash of pasta water and let it bubble.",
      "Finely grate 80 g of Pecorino Romano. Mix it with a little warm pasta water to make a paste. Toss the drained spaghetti with the pepper, then take the pan off the heat. Once the sizzling stops, stir in the cheese, loosening it with more pasta water until the sauce clings to every strand.",
    ],
  },
  {
    title: "Luca’s pasta bench",
    category: "Culture",
    summary: "A quiet hour in the kitchen",
    image: "./pasta-bench.webp",
    paragraphs: [
      "Between the last lunch order and the first dinner booking, Luca rolls out a sheet of pasta on the long wooden bench. He lifts one corner against the window. A faint outline of the shutters shows through.",
      "His grandmother used to slip a newspaper under the dough. When she could read the headlines, it was time to fold the sheet and cut it into ribbons.",
    ],
  },
  {
    title: "Lemon ricotta cake",
    category: "Recipes",
    summary: "A slice for the terrace",
    image: "./lemon-ricotta-cake.webp",
    paragraphs: [
      "Heat the oven to 175°C and butter a 20 cm round tin. Rub the grated zest of two lemons into 150 g of sugar. Beat with 100 g of soft butter until pale, then add three eggs, one at a time.",
      "Stir in 250 g of drained ricotta. Fold in 180 g of flour, two teaspoons of baking powder and a pinch of salt. Bake for 40–45 minutes, until a skewer comes out clean. Cool before dusting with icing sugar.",
    ],
  },
];

export const products = [
  {
    name: "Olive oil",
    detail: "Extra virgin · 500 ml",
    price: 18,
    image: "./olive-oil.webp",
  },
  {
    name: "Pasta plate",
    detail: "Hand-painted · 24 cm",
    price: 32,
    image: "./pasta-plate.webp",
  },
  {
    name: "Tavola cookbook",
    detail: "Cucina Romana · Hardback",
    price: 22,
    image: "./cookbook.webp",
  },
] as const;

export type Product = (typeof products)[number];
