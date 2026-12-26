# Noma

A standalone furniture storefront built with React 19, TypeScript, Vite and Tailwind CSS. It includes an interactive room, a searchable catalog, optional WebGL product views, material studies and a browser-local shopping bag. Checkout is a demonstration. It sends no payment or order.

## Run locally

Use Node.js 26 and pnpm 10.33.4 for the tested configuration. Run these commands from this folder.

```sh
pnpm install
pnpm dev
```

The first command installs the image encoder and the development tools. Development and production builds generate responsive images from the local artwork. Restart the development server after replacing image files. An installed browser is only needed to regenerate the four 3D posters.

```sh
pnpm typecheck
pnpm build
pnpm preview
```

Deploy the entire `dist/` folder to a static HTTP host. Relative URLs support a subdirectory such as `/shop/`. Keep the `assets/` and `optimized/` folders alongside `index.html`. Use long immutable caching only for hashed assets. Revalidate the HTML, posters and other images on deployment because their URLs are stable. The page needs JavaScript.

## Customize the storefront

| Change | Start here |
| --- | --- |
| Products, prices, order, categories and studio notes | [src/catalog.ts](src/catalog.ts) |
| Title, description, initial loading treatment and hero preloads | [index.html](index.html) |
| Wordmark, navigation, room heading and hero image description | [src/showroom.tsx](src/showroom.tsx) |
| Collection, footer, product detail and journal | [src/app.tsx](src/app.tsx) |
| Colors, type, spacing and responsive layouts | [src/style.css](src/style.css) |
| Bag storage key, quantities and demo checkout | [src/bag.tsx](src/bag.tsx) |

### Add a product

Place a square photograph such as `bench.webp` in `public/`. Define the product in `src/catalog.ts` before the collection and add it to `pieces`. Categories are derived from that array. Use stable, unique IDs so changing the displayed name preserves the bag. Prices use USD.

```ts
const bench: Piece = {
  id: "cove",
  name: "Cove bench",
  category: "Seating",
  image: "./bench.webp",
  material: "White oak",
  texture: "oak",
  price: 680,
  size: "120 × 36 × 44",
  detail: "A low entryway bench with a solid oak seat.",
};
```

Leave out `model` for a photographic card. A custom image loads directly until you register responsive variants in [the encoder](images.mjs) and [the photo component](src/photo.tsx). Replacing a photograph does not generate matching geometry. Only use a model if the geometry, textures and poster match your piece.

### Change the room or material studies

- Keep the landscape and portrait crops aligned with the two sets of paths in [src/room.tsx](src/room.tsx). Paths are measured in original image pixels. Their order matches `roomPieces` in the catalog. The first item is the fallback if the room fails.
- Image widths and display sizes live in [src/images.json](src/images.json). Keep the hero preload candidates in `index.html` synchronized when changing those widths. The current room crops are 1672 × 941 and 941 × 1672.
- The studio pairs each study with a product reference. Replace the material master in `artwork/`, adjust the crop in `images.mjs` and update the small swatch in `src/previews/`. Preserve the original numbered images while using the supplied 3D materials. Their crop coordinates depend on those files.

### Change a 3D view

The camera and renderer are in [src/orbit/index.ts](src/orbit/index.ts). Each model has its own shader. The room plate, lighting and shadows are shared. After editing a model, camera, texture or light, regenerate the first frames and rebuild.

```sh
pnpm exec playwright install chromium
pnpm render:cards
pnpm build
```

The renderer requires WebGL 2 on the build machine for this step. Keep the generated `public/*-still.avif` files with the source. Browsers with touch input or reduced motion use product photographs. The interactive bundle loads on hover or keyboard focus on supported desktops. If it fails, the card still opens the product.

## Before publishing

1. Replace the sample products and editorial copy. Set a unique bag storage key for each store hosted on the same origin.
2. Connect your own checkout and order service before accepting orders. Validate product IDs, prices, currency, quantities, inventory and taxes on the server.
3. Check portrait and landscape room outlines, keyboard navigation, touch scrolling, drag cancellation, search reset, bag persistence and checkout. Check with reduced motion and WebGL disabled.
4. Inspect the network waterfall with an empty cache. At the top of the page expect one room image. The catalog, material studies and 3D textures load separately as visitors interact.
