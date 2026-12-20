# Vibe Gallery

A collection of interactive websites built with AI. Each piece lives in its own npm workspace under `apps/` and can be built independently.

## 01 · [In Motion](apps/in-motion)

A single-page portfolio that follows a traveler through three worlds. Paddle across a moonlit lake in **Ink Wash**, run through the city in **Tech**, and feed a white stag in **Fantasy**.

Use **1**, **2** and **3** to stay in a scene. Choose **Auto** to resume the tour. Tap the lake to make ripples or the mist to part it. Visitors who prefer reduced motion start with the animation paused.

## Run locally

Use Node.js 26 and npm. From the repository root, run

```sh
npm ci
npm run dev
```

## Build

`npm run build` builds all workspaces. Open `apps/in-motion/dist/index.html` directly in a browser or run `npm run preview`. The standalone page embeds the artwork, animation, fonts and font licenses. External project links need a connection.

To build just In Motion, run `npm run build --workspace @vibe-gallery/in-motion`.

## Add a piece

Create `apps/<slug>/package.json` with a unique package name and its own build script. Run `npm install` at the root to update the shared lockfile. Each piece can choose its own framework and output directory.
