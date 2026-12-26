# Vibe Gallery

A Next.js App Router gallery with 10 independent, full-page works. Search titles, technologies, tags, categories, accession numbers and curatorial notes with **⌘K** or **Ctrl+K**. The dashboard remembers saved sites and layout in your browser. Switch to **List view** to see accession numbers, categories and captions.

Each demo is a self-contained **React 19, Vite 8, TypeScript and Tailwind CSS v4** project. The Next.js gallery also renders Between Worlds directly so scene links stay in the address bar.

| Work | Rendering | React hook | Tested with |
| --- | --- | --- | --- |
| [Between Worlds](sites/in-motion) | Canvas 2D | [useJourney](sites/in-motion/src/use-journey.ts) | Node.js test runner, Playwright |
| [Phase Shift](sites/phase-shift) | Canvas 2D | [useParticleWaves](sites/phase-shift/src/use-particle-waves.ts) | Vitest, Playwright |
| [Forma](sites/forma) | WebGL 2 with a Canvas 2D fallback | [useSculpture](sites/forma/src/use-sculpture.ts) | Playwright |

Search by technology or test tool, open the book icon on a card for full details, or compare two stacks alongside their works. Select a cover to open the work directly. Former sample bookmarks and search numbers still work.

| Template | Try it |
| --- | --- |
| [Noma](sites/noma) | Hover or hold to outline a piece. Release to open its card. |
| [Yuki Mori](sites/yuki-mori) | Explore the illustrations and draft a print request by email. |
| [Poppiq](sites/poppiq) | Choose a favorite flavor, find a store by city and fill a bag. |
| [Mae Lee](sites/mae-lee) | Read track notes for the fictional K-pop mini album Air Kiss and save concept photos. |
| [Kado](sites/kado) | Explore the studio’s projects and design journal in Japanese. Compare the three covers on the standalone site with `?edition=print`, `?edition=engawa` (default) and `?edition=shade`. |
| [Little Planet](sites/little-planet) | Explore six places or solve four pairs of clues by changing the weather and time of day. |
| [Tavola](sites/crema) | Visit a Roman trattoria from breakfast to dinner, browse kitchen stories and recipes, and try the demo shop for olive oil, pasta plates and the Tavola cookbook. |

Each template has a route under `/sites/<folder-name>/`. Checkout is simulated in the browser. Replace store listings, sample products and `.example` email addresses before launch. Connect your own checkout service for real orders. See [artwork and prompts](ARTWORK.md) for the local images.

### Interactive animation demos

- `/sites/in-motion/` tells an interactive story in three scenes, from a moonlit lake through a neon city to a forest. Between Worlds keeps its original In Motion address and search alias. Choose 1–3 to pin a world, copy its link (such as `?scene=fantasy`), or select Auto to resume touring.
- `/sites/phase-shift/` draws a field of moving particles. Choose Drift, Orbit or Still, then adjust Rate for speed, Depth for wave height and Mix for the strength of the ripples. A zero rate or the system’s reduced motion setting holds the wave still.
- `/sites/forma/` exhibits three chrome sculptures. Watch the strand draw itself, then choose Next object to reshape it or Objects to select a piece. Drag in two axes, use arrow keys on the canvas or choose Spin. Change the backdrop to see the reflections shift. Reduced motion skips the entrance, drift and transitions. Canvas 2D provides an interactive fallback when WebGL 2 is unavailable.
- `/compare/` pairs two live works. The URL records the selection, so a comparison can be shared.

## Use a demo as a template

Copy one folder from `sites/` without `node_modules`, `.turbo` or `dist`. Run `pnpm install` and `pnpm dev` inside the copy. In the repository, run `pnpm --dir sites/forma dev` or substitute the other folder name. Use `pnpm typecheck`, `pnpm build` and `pnpm preview` to verify the result. Deploy the contents of that site's `dist/` together. Vite builds relative URLs so each demo can run under a subdirectory.

Start at `src/main.tsx` to find the page component and stylesheet. React handles controls and playback state. The hooks connect the page to the TypeScript renderers and release their resources on unmount. The animation loops draw directly to the canvas. Keep the accompanying CSS for masks, keyframes and responsive layout. The three animation demos use Tailwind utilities without Preflight.

The other seven templates include Tailwind Preflight. For most of them, edit content in `src/app.tsx`, replace the WebP files under `public/` and adjust type, color and responsive rules in `src/style.css`. Each template includes its own dialog component. Noma, Poppiq and Tavola also include a local `useBag` hook in `src/bag.tsx`. These files travel with the template so you can copy a single folder without the gallery.

Follow the [Noma setup and customization guide](sites/noma/README.md) to run the furniture template independently. Edit [the catalog](sites/noma/src/catalog.ts) to add products, reorder cards or pair material studies with products. The image build generates responsive AVIF files and WebP fallbacks. The optional WebGL viewer loads on the first eligible card interaction.

For Tavola, edit the time-of-day scenes, opening hours, menu, stories and shop products in [content.ts](sites/crema/src/content.ts). Each story names its image so you can reorder stories freely. If you replace the morning image, update the preload in [index.html](sites/crema/index.html) too. The shared type and colors live in `src/style.css`, with separate styles for the postcard, page sections and dialogs. The `crema` folder and route keep existing links working.

For example, copy `use-particle-waves.ts`, `waves.ts` and `controls.ts` from Phase Shift into a React 19 project for a standalone background.

```tsx
import { useParticleWaves } from "./use-particle-waves";

export function WaveBackground() {
  const { canvasRef } = useParticleWaves({ rate: 42, depth: 78, mix: 62 });
  return <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 size-full" />;
}
```

## Develop and test

Use Node.js 26 and pnpm 10.33.4 from the repository root. Run `pnpm install --frozen-lockfile`, then `pnpm dev` and open [localhost:3000](http://localhost:3000).

The [Next.js gallery](apps/gallery) and [works](sites) share a pnpm workspace. Turborepo follows the gallery's workspace dependencies and builds the works in parallel. Next.js then renders the gallery and all work routes into one static export. Between Worlds shares the gallery runtime. The other nine works run their Vite builds in iframes.

- Run `pnpm build` from the root for a complete release. Each selected workspace runs its uncached clean task before building or restoring cached files. Clean tasks still run on cache hits.
- Inspect the build graph with `pnpm exec turbo run build --filter=@vibe-gallery/gallery --dry`. For local debugging of one work, use `pnpm exec turbo run build --filter=@static/forma`.
- Changing a work invalidates its build and the final gallery export. Other work builds can reuse the cache. A fresh runner without a restored cache builds everything. No remote cache credentials are required.
- The gallery imports the Between Worlds component directly from its TypeScript source. Restart `pnpm dev` after editing standalone works or Between Worlds’ public assets to refresh their staged copies.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium webkit
pnpm test:e2e
```

The root test command covers both Node.js tests and the Vitest suite. Playwright starts a local preview of the built site. Set `GALLERY_URL` to run against an existing deployment. For manual checks, run `pnpm preview`.

### CI coverage

Every pull request runs lint, type checks, unit tests and a complete gallery build. Turbo restores unchanged tasks from the Actions cache. Desktop Chromium and mobile WebKit test the same export in parallel. The `verify` check requires the build and both browsers to pass. Pushing another commit cancels the previous run for that PR.

- Put each work’s browser tests in `tests/browser/sites/<slug>.spec.ts`, using the directory name from `sites/`. A PR limited to those sites and their specs runs their tests plus the shared loading and navigation smoke tests. Edits to `README.md` and `ARTWORK.md` can accompany these changes.
- Between Worlds, Phase Shift and Forma also run the gallery and font suites. Update [the scope rules](scripts/browser-scope.ts) when adding cross-site tests.
- Shared changes, missing site specs and pushes to `main` run the full browser suite. Local runs also default to full coverage. To inspect the selection for a committed branch, run `GALLERY_PR_BASE=$(git merge-base origin/main HEAD) pnpm test:e2e --list`.

### Measure Noma image delivery

Run [the benchmark](scripts/measure-noma.mjs) against two static exports at different URLs. Keep a copy of the first export outside `apps/gallery/out` before rebuilding. Serve each with the same configuration as `pnpm preview`.

```sh
node scripts/measure-noma.mjs http://127.0.0.1:43921 http://127.0.0.1:43922 > runs.json
SHOP=click RUNS=3 node scripts/measure-noma.mjs http://127.0.0.1:43921 http://127.0.0.1:43922 > shop.json
```

The script alternates builds in fresh Chromium contexts with 4 Mbps down, 1 Mbps up and 100 ms simulated latency. Compare medians by profile. `showroomMs` measures from Gallery navigation to the frame following loader removal with a loaded hero and enabled controls. `initialBytes` counts encoded photo bodies through network idle before scrolling. `totalImageBytes` includes the collection and studio. `gridReadyMs` measures time to decode all four product images after an instant jump, or after activating Shop collection with `SHOP=click`. In click mode, `scrollMs` records when both the grid is decoded and the anchor has reached the top.

## Gallery UI

The gallery pairs Golden Crane artwork with the D4 SVG wordmark. Open **Appearance** with the sun or moon at the right end of the toolbar to choose Light, Dark or System. The browser remembers the color mode for the dashboard, previews and comparison view. Each work keeps its own colors.

The dashboard, comparison page and switcher use Tailwind CSS v4 and shadcn/ui with Base UI (`base-nova`). Install components from `apps/gallery` with the official CLI, for example `pnpm exec shadcn add tooltip`. Keep the CLI files in `components/ui` unchanged. Apply local styles with `className` and theme variables in [gallery.css](apps/gallery/app/gallery.css).

Use `.gallery-ui` on gallery containers and portaled content such as dialogs. The gallery skips global Tailwind Preflight so each work keeps its own browser defaults.

### Fonts

[RootLayout](apps/gallery/app/layout.tsx) loads the variable families through `next/font/google`. Use `var(--font-dm-sans)` for interface text and `var(--font-newsreader)` for editorial text. Newsreader includes true italics. Reuse these variables in new native gallery pages.

A clean build needs access to Google Fonts. Visitors load the fonts from the site itself. [Font notices](apps/gallery/public/font-licenses.txt) ship with the export. The offline Between Worlds page embeds the same exported font files.

The standalone Vite builds use local Fontsource assets. The gallery export adds font rules to Forma and Phase Shift so they reuse the same cacheable DM Sans assets as the dashboard. The offline story embeds the Vite entry, artwork and exported gallery fonts in one HTML file.

## Add a work

Use a unique slug for each page. The gallery, switcher and comparison tool read the same [catalog](apps/gallery/app/catalog.ts). The dashboard only loads thumbnail images until someone opens a work.

Supply `stack` and `tests` as string arrays for the technologies and test tools used. The grid highlights the first two technologies. Numbered works appear in accession order before unnumbered works. For the collection label, set an optional stable `accession` such as `VG-004` and a one-sentence `caption`. Use `S-` for sample numbers. Captions appear in list view. Set `compact` to `true` to start with the gallery controls collapsed. A live entry with a `reading` gets a book icon that opens the curatorial note. Clicking its cover still goes directly to the work. In a note or sample preview, use the previous and next buttons or the left and right arrow keys to browse the current results. Escape returns focus to the entry that opened the viewer.

### React and Next.js

Use [Between Worlds](sites/in-motion) as a template for a React workspace under `sites/<slug>`. Add the package to the [gallery dependencies](apps/gallery/package.json) with `workspace:*` and run `pnpm install`. Import its component in `apps/gallery/app/sites/<slug>/page.tsx` and add the route to `nativeSites` in the catalog. For Tailwind utilities, include the work's source path in [gallery.css](apps/gallery/app/gallery.css). Disable prefetch on links to works. Clean up animation frames, media and listeners when leaving a page. The [shared layout](apps/gallery/app/sites/layout.tsx) supplies the collapsible navigation.

### Plain HTML and Vite

For plain HTML, put a file or a directory with an `index.html` under [apps/gallery/works](apps/gallery/works). Use relative URLs such as `./images/moon.webp`.

For a separate build, follow [Forma](sites/forma). Create a private workspace at `sites/<name>` named `@static/<name>` with a build script producing `dist/index.html` and its assets. Include the same `clean` script as Forma so Turbo can remove obsolete files before restoring a cached build. Keep `base: "./"` in the Vite config. Use hash routing or configure client-side routes for the deployment path. Register the workspace from the repository root.

```sh
pnpm --filter @vibe-gallery/gallery add '@static/<name>@workspace:*'
```

The [staging script](apps/gallery/stage-works.mjs) copies each declared static package to `/works/<name>/`. The directories `apps/gallery/public/works` and `apps/gallery/public/in-motion` are generated. Staging skips dotfiles and checks existing files against `apps/gallery/.staged-files.json`. If it reports manual changes, move the files to their source directories before retrying. If the record is missing, move the generated directories aside and review their contents before discarding them. Store original files in the source folders above or [Between Worlds’ public directory](sites/in-motion/public).

The build discovers both formats and generates a gallery page around the original document. The iframe separates styles and scripts. Only publish reviewed code. Files in `public/` are public and run on the gallery's origin. Keep credentials and untrusted uploads outside this directory.

For a readable URL, thumbnail or custom category, add an entry to [work-details.json](apps/gallery/app/work-details.json) keyed by the original URL. Encode special characters in that key. A folder uses `/works/<name>/index.html`.

```json
{
  "/works/Star%20Map.html": {
    "slug": "star-map",
    "name": "Star Map",
    "category": "Experimental",
    "cover": "/gallery/star-map.webp",
    "keywords": "astronomy stars 星空"
  }
}
```

Restart the dev server after adding files and rebuild before publishing. Check the work at `/sites/star-map/`.

## Deploy

Use one Vercel project with the repository root as its Root Directory. [vercel.json](vercel.json) runs `pnpm build` and publishes only `apps/gallery/out`. The project uses the static preset with no SSR, ISR or Vercel Microfrontends. Keep the pnpm lockfile in version control for package manager detection. The static host must serve the export at the root and preserve relative asset URLs. The separate [offline edition](apps/gallery/dist/index.html) bundles Between Worlds alone with its artwork, fonts and font licenses.
