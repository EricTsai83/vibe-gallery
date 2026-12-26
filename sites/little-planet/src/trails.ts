// Coordinates in the 1254 × 1254 illustration. Several daisies share one answer.
export const places = {
  Windmill: {
    bounds: [[475, 285, 302, 268]],
    fact: "A gust lifts the leaves, turns the sails and carries the chimney smoke away.",
  },
  Sheep: {
    bounds: [
      [400, 592, 121, 100],
      [570, 645, 121, 100],
    ],
    fact: "The woolly gardeners lift their heads to listen, then go back to grazing.",
  },
  Waterfall: {
    bounds: [[869, 887, 160, 394]],
    fact: "Rain sends more water over the edge and raises a cloud of spray.",
  },
  Cottage: {
    bounds: [[818, 477, 346, 242]],
    fact: "The baker lights the kitchen first, then the attic. Tap again to switch the lamps.",
  },
  Oak: {
    bounds: [
      [860, 192, 528, 296],
      [1063, 326, 171, 174],
    ],
    fact: "A gust shakes loose a handful of leaves. Watch where the wind takes them.",
  },
  Daisies: {
    bounds: [
      [271, 652, 128, 118],
      [448, 753, 108, 93],
    ],
    fact: "Butterflies come for nectar. At dusk the fireflies take their place.",
  },
} as const;

export type Place = keyof typeof places;
export const names = Object.keys(places) as Place[];
export type Sky = { night: boolean; rain: boolean };

type Step = {
  place: Place;
  clue: string;
  hint: string;
  sky: Partial<Sky>;
};
type Trail = [Step, Step];

// Each pair is a short journey. Keep both steps together when shuffling.
export const trails: Trail[] = [
  [
    {
      place: "Windmill",
      sky: { rain: false },
      clue: "When the rain stops, find the stone teeth that turn grain to dust.",
      hint: "Clear the sky. Look for the wooden sails above the hill.",
    },
    {
      place: "Cottage",
      sky: { night: true },
      clue: "Under cover of darkness, deliver the flour where the loaves rise.",
      hint: "Switch to night and follow the path to the red door.",
    },
  ],
  [
    {
      place: "Waterfall",
      sky: { rain: true },
      clue: "Bring a shower. Where does the island spill what it cannot hold?",
      hint: "Switch on rain, then follow the stream over the cliff.",
    },
    {
      place: "Daisies",
      sky: { rain: false, night: false },
      clue: "Now let the sun dry the white petals with golden hearts.",
      hint: "Choose a clear day. Look among the rocks below the flock.",
    },
  ],
  [
    {
      place: "Oak",
      sky: { night: true, rain: false },
      clue: "Beneath the stars, find the crown that wears a thousand leaves.",
      hint: "On a clear night, look high above the roof.",
    },
    {
      place: "Sheep",
      sky: { night: false },
      clue: "At first light, wake the two clouds that left hoofprints in the grass.",
      hint: "Bring back daylight. Find the pair below the fence.",
    },
  ],
  [
    {
      place: "Daisies",
      sky: { night: true },
      clue: "After sunset, look for tiny suns still blooming at the cliff’s edge.",
      hint: "At night, search the front of the meadow for white flowers.",
    },
    {
      place: "Oak",
      sky: { rain: true },
      clue: "Call down rain. Find the living umbrella that shelters the roof.",
      hint: "Switch on rain and find the tallest tree.",
    },
  ],
  [
    {
      place: "Sheep",
      sky: { rain: false },
      clue: "While the grass is dry, find the gardeners who never need shears.",
      hint: "Stop the rain. Look for two warm coats in the meadow.",
    },
    {
      place: "Cottage",
      sky: { night: true, rain: true },
      clue: "A storm rolls in after dark. Knock where the hearth is warm.",
      hint: "Make a rainy night and visit the house.",
    },
  ],
  [
    {
      place: "Waterfall",
      sky: { night: true },
      clue: "By moonlight, trace a silver ribbon that has no shore below.",
      hint: "At night, follow the water down the rock face.",
    },
    {
      place: "Windmill",
      sky: { night: false, rain: false },
      clue: "Bring back the sun. Find four wings that fly but never leave.",
      hint: "On a clear day, visit the tower above the pasture.",
    },
  ],
];

// Each route visits all six places. Never repeat an opening on replay.
export const routes = [
  [0, 1, 2, 3],
  [1, 0, 2, 3],
  [2, 1, 0, 3],
  [3, 0, 2, 1],
  [4, 2, 5, 3],
  [5, 2, 3, 4],
  [2, 5, 4, 3],
  [3, 4, 5, 2],
].map((ids) => ids.flatMap((id) => trails[id]));

export type Mode = "home" | "explore" | "play";
type Game = {
  mode: Mode;
  round: number;
  route: Step[];
  found: Place[];
  notice: string;
  hint: boolean;
};

export function beginRound(mode: Mode, previous?: Game): Game {
  // Remember the last opening even when going home between games.
  let route = previous?.route ?? [];
  if (mode === "play") {
    const choices = routes.filter(([first]) => first.place !== route[0]?.place);
    route = choices[Math.floor(Math.random() * choices.length)];
  }
  return {
    mode,
    round: (previous?.round ?? 0) + 1,
    route,
    found: [],
    notice: "",
    hint: false,
  };
}

export function visit(game: Game, place: Place, sky: Sky): Game {
  const { mode, found, route } = game;
  if (mode === "home") return game;
  if (mode === "explore") {
    return {
      ...game,
      found: found.includes(place) ? found : [...found, place],
      notice: place + " · " + places[place].fact,
    };
  }

  const step = route[found.length];
  if (!step) return game;
  const second = found.length % 2 === 1;
  const next = { ...game, hint: false };
  if (step.place !== place) {
    return second
      ? {
          ...next,
          found: found.slice(0, -1),
          notice: "Wrong turn. Try this pair again.",
        }
      : { ...next, notice: "Try another spot. Look for a detail in the clue." };
  }
  if (step.sky.night !== undefined && step.sky.night !== sky.night) {
    next.notice = step.sky.night
      ? "Right place. Come back after dark."
      : "Right place. Come back in daylight.";
  } else if (step.sky.rain !== undefined && step.sky.rain !== sky.rain) {
    next.notice = step.sky.rain
      ? "Right place. Try it in the rain."
      : "Right place. Wait for clear skies.";
  } else {
    next.found = [...found, place];
    next.notice = second
      ? "Trail complete. Follow the next pair."
      : "One more stop. A wrong turn restarts this pair.";
  }
  return next;
}
