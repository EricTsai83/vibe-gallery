export const artist = {
  name: "Yuki Mori",
  tagline: "Illustrator in Tokyo",
  greeting: "Hi, I’m Yuki!",
  bio: "I draw small animals with big plans. From my Tokyo studio I make picture books, posters and prints with pencils, ink and a very noisy printer.",
  email: "hello@yukimori.example",
  print: "Signed A4 art print · ¥2,800",
};

export type Work = {
  name: string;
  image: string;
  alt: string;
  kind: string;
  format: "poster" | "book" | "record" | "postcard";
  story: string;
};

export const works: Work[] = [
  {
    name: "Roller Club",
    image: "./0.webp",
    kind: "Poster",
    format: "poster",
    alt: "A white rabbit racing along on red roller skates",
    story:
      "A Saturday skating club for kids in Koenji. The rabbit started as a doodle on my train ticket.",
  },
  {
    name: "Kite Day",
    image: "./1.webp",
    kind: "Picture book",
    format: "book",
    alt: "An orange cat flying a striped kite",
    story:
      "A little cat borrows the wind for one afternoon. Here’s the cover of a picture book about the cat’s first flight.",
  },
  {
    name: "Bear on Air",
    image: "./2.webp",
    kind: "Record sleeve",
    format: "record",
    alt: "A brown bear strumming a blue guitar",
    story:
      "A sleepy bear plays an evening concert for the neighbourhood. Sleeve artwork for a collection of lullabies.",
  },
  {
    name: "Garden Friends",
    image: "./3.webp",
    kind: "Stationery",
    format: "postcard",
    alt: "A rabbit watering enormous red and white flowers",
    story: "Spring postcards for a neighbourhood flower shop. Printed on a soft, speckled stock.",
  },
];
