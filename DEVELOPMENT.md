# Vibe Gallery development guide

[Quick start](README.md#run-locally) · [Templates](#use-a-demo-as-a-template) · [Testing](#develop-and-test) · [Add a work](#add-a-work) · [Deployment](#deploy)

The first run builds the standalone works before starting Next.js. For live updates while editing one work, run its Vite server directly, for example `pnpm --dir sites/forma dev`. Restart the gallery to refresh the staged files.

## Use a demo as a template

Each folder under [sites](sites) is a standalone **React 19, Vite 8, TypeScript and Tailwind CSS v4** project. Copy one folder without `node_modules`, `.turbo` or `dist`. Run `pnpm install` and `pnpm dev` inside the copy. Use `pnpm typecheck`, `pnpm build` and `pnpm preview` to verify the result. Deploy the entire `dist/` directory. Vite builds relative URLs so each demo can run under a subdirectory.

### Storefronts, portfolios and other templates

Start at `src/main.tsx` to find the page component and stylesheet. Most templates keep content in `src/app.tsx`, images in `public/` and responsive rules in `src/style.css`. All seven include Tailwind Preflight and a local dialog component. Noma, Poppiq and Tavola also include a `useBag` hook in `src/bag.tsx`.

- [Noma’s setup guide](sites/noma/README.md) covers the [product catalog](sites/noma/src/catalog.ts), responsive AVIF and WebP images and the optional WebGL viewer.
- [Yuki Mori’s setup guide](sites/yuki-mori/README.md) explains how to replace the artwork, update print options and keep the day and night illustrations aligned.
- To compare Kado’s covers, append `?edition=print`, `?edition=engawa` (default) or `?edition=shade` to its standalone Vite URL.

For Tavola, edit the time-of-day scenes, opening hours, menu, stories and shop products in [content.ts](sites/crema/src/content.ts). Each story names its image so you can reorder stories freely. If you replace the morning image, update the preload in [index.html](sites/crema/index.html) too. The shared type and colors live in `src/style.css`, with separate styles for the postcard, page sections and dialogs. The public route is `/sites/tavola/` and the workspace remains in `sites/crema`.

Checkout is simulated in the browser. Replace sample products, store listings and `.example` email addresses before launch. Connect your own checkout service for real orders.

### Animation demos

| Work | Renderer | React hook | Tests |
| --- | --- | --- | --- |
| Between Worlds | Canvas 2D | [useJourney](sites/in-motion/src/use-journey.ts) | Node.js, Playwright |
| Phase Shift | Canvas 2D | [useParticleWaves](sites/phase-shift/src/use-particle-waves.ts) | Vitest, Playwright |
| Forma | WebGL 2 with an interactive Canvas 2D fallback | [useSculpture](sites/forma/src/use-sculpture.ts) | Playwright |

React manages controls and playback. The hooks connect the page to TypeScript renderers and release resources on unmount. Keep the accompanying CSS for masks, keyframes and responsive layout. These three demos use Tailwind utilities without Preflight.

- **Between Worlds** keeps In Motion as a search alias. Select a scene to pin it and share its URL, such as [the forest](https://vg.ericts.com/sites/between-worlds/?scene=fantasy). Choose **Auto** to resume the tour.
- **Phase Shift** starts with the Drift preset. Try Orbit or Still, then adjust **Rate** for speed, **Depth** for wave height and **Mix** for ripple strength. Reduced motion holds the wave still.
- **Forma** lets you pick a sculpture from **Objects**, rotate it with the arrow keys or choose **Spin**. Change the backdrop to see the reflections shift. Reduced motion skips the entrance, drift and transitions.

To use Phase Shift as a background, copy `use-particle-waves.ts`, `waves.ts` and `controls.ts` from [its source folder](sites/phase-shift/src) into a React 19 project. This example uses Tailwind to fill a positioned parent.

```tsx
import { useParticleWaves } from "./use-particle-waves";

export function WaveBackground() {
  const { canvasRef } = useParticleWaves({ rate: 42, depth: 78, mix: 62 });
  return <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 size-full" />;
}
```

### Holographic cards

[Badass](sites/prism) uses [vgpu](https://vgpu.sh/) with a Canvas 2D fallback. Move a finger or pointer over a card to shift the reflection. **Reveal** switches between gold SSR and silver UR editions in either direction. The arrows switch instantly. Turn off all active effects to see the matte print, then save a PNG.

Open [Studio](sites/prism/README.md) to try the same finishes with your own images. Choose **Framed** to compare gold and silver on one image, or upload a custom back. Position text on each side, then choose **Preview** and **Reveal** to try Solar or Neon. Files stay in the browser until reload. Use `?studio` on the standalone Vite page to open the editor directly.

## Develop and test

The [Next.js gallery](apps/gallery) and [works](sites) share a pnpm workspace. Turborepo follows the gallery's workspace dependencies and builds the works in parallel. Next.js then renders the gallery and all work routes into one static export. The gallery imports Between Worlds directly so scene links stay in the address bar. The other ten works run their Vite builds in iframes.

- Run `pnpm build` from the root for a complete release. Each selected workspace runs its uncached clean task before building or restoring cached files. Clean tasks still run on cache hits.
- Inspect the build graph with `pnpm exec turbo run build --filter=@vibe-gallery/gallery --dry`. For local debugging of one work, use `pnpm exec turbo run build --filter=@static/forma`.
- Changing a work invalidates its build and the final gallery export. Other work builds can reuse the cache. A fresh runner without a restored cache builds everything. No remote cache credentials are required.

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

CI runs lint, type checks, unit tests and a complete gallery build on pull requests targeting `main` and pushes to `main`. Turbo restores unchanged tasks from the Actions cache.

On pull requests, desktop Chromium and mobile WebKit test the same export in parallel. The `verify` check requires the build and both browsers to pass. Pushing another commit cancels the previous run for that PR. Pushes to `main` skip browser tests, so `verify` checks only the build job.

- Put each work’s browser tests in `tests/browser/sites/<slug>.spec.ts`, using the directory name from `sites/`. A PR limited to those sites and their specs runs their tests plus the shared loading and navigation smoke tests. Edits to `README.md` can accompany these changes.
- Between Worlds, Phase Shift and Forma also run the gallery and font suites. Update [the scope rules](scripts/browser-scope.ts) when adding cross-site tests.
- PRs with shared changes or missing site specs run the full browser suite. Local runs default to full coverage. To inspect the selection for a committed branch, run `GALLERY_PR_BASE=$(git merge-base origin/main HEAD) pnpm test:e2e --list`.

### Automatic gallery covers

On a push to `main`, [Gallery CI](.github/workflows/ci.yml) compares the whole push with the previous revision. For changed works under `sites/`, `apps/gallery/works/` or a native gallery site route, [the capture script](apps/gallery/capture.mjs) opens the built work in Chromium at 1152 × 768 with reduced motion. It waits for the opening view, local images and fonts. A failed or blank capture stops publication and leaves the checked-in covers intact.

A separate job uses the workflow token to push just the changed cover images to `main`. The branch must allow that write. The job skips a cover when its site or image has changed again. A cover-only commit selects no sites. The next deployment builds responsive previews from the new originals. Pull requests never push images.

To refresh a cover without changing a site, run **Gallery CI** on **main** with its slug (for example, `badass`) or `--all`. To inspect the same screenshots locally, run the following from the repo root.

```sh
pnpm build
pnpm exec playwright install chromium
node apps/gallery/capture.mjs badass
```

Changed files go to the ignored `apps/gallery/.captures/<slug>/gallery/` directory. The local capture command never edits the original or pushes to GitHub.

### Measure gallery performance

After `pnpm build`, serve the export with `pnpm preview --listen tcp://127.0.0.1:43921`. With Chrome installed, run the [mobile Lighthouse audit](scripts/measure-gallery.mjs) in a separate terminal. The command downloads the pinned CLI into the npm cache.

```sh
npm exec --yes --package=lighthouse@13.9.1 -- node scripts/measure-gallery.mjs http://127.0.0.1:43921 > scores.jsonl
RUNS=1 npm exec --yes --package=lighthouse@13.9.1 -- node scripts/measure-gallery.mjs http://127.0.0.1:43921 / /compare/ /sites/forma/
```

The default run measures the home page, default comparison and every work in the local export three times each. Set `WORKS=1` to also measure each iframe document directly, or pass a path such as `/works/noma/index.html` for a focused run. Each JSON line includes the route, median Performance score and individual measurements. The command exits unsuccessfully if any median falls below 95/100, an audit fails or an expected document fails to load. Use an odd number of runs and keep the computer idle for repeatable comparisons.

Lighthouse simulates a mobile visit. Its largest contentful paint can come from the gallery controls and miss artwork inside an iframe. Check transferred bytes, work-specific browser tests and the actual time to interact with the work as well. Scores vary with the host, browser and available CPU.

### Measure Noma image delivery

Run [the benchmark](scripts/measure-noma.mjs) against two static exports at different URLs. Keep a copy of the first export outside `apps/gallery/out` before rebuilding. Serve each with the same configuration as `pnpm preview`.

```sh
node scripts/measure-noma.mjs http://127.0.0.1:43921 http://127.0.0.1:43922 > runs.json
SHOP=click RUNS=3 node scripts/measure-noma.mjs http://127.0.0.1:43921 http://127.0.0.1:43922 > shop.json
```

The script alternates builds in fresh Chromium contexts with 4 Mbps down, 1 Mbps up and 100 ms simulated latency. Compare medians by profile. `showroomMs` measures from Gallery navigation to the frame following loader removal with a loaded hero and enabled controls. `initialBytes` counts encoded photo bodies through network idle before scrolling. `totalImageBytes` includes the collection and studio. `gridReadyMs` measures time to decode all four product images after an instant jump, or after activating Shop collection with `SHOP=click`. In click mode, `scrollMs` records when both the grid is decoded and the anchor has reached the top.

## Gallery UI

The gallery pairs Golden Crane artwork with the D4 SVG wordmark. The gallery follows the system theme until you click the moon or sun at the right end of the toolbar to switch between light and dark mode. The browser remembers the color mode for the dashboard, previews and comparison view. Each work keeps its own colors.

The dashboard, comparison page and switcher use Tailwind CSS v4 and shadcn/ui with Base UI (`base-nova`). Install components from `apps/gallery` with the official CLI, for example `pnpm exec shadcn add tooltip`. Keep the CLI files in `components/ui` unchanged. Apply local styles with `className` and theme variables in [gallery.css](apps/gallery/app/gallery.css).

Use `.gallery-ui` on gallery containers and portaled content such as dialogs. The gallery skips global Tailwind Preflight so each work keeps its own browser defaults.

### Fonts

[RootLayout](apps/gallery/app/layout.tsx) loads the variable families through `next/font/google`. Use `var(--font-dm-sans)` for interface text and `var(--font-newsreader)` for editorial text. Newsreader includes true italics. Reuse these variables in new native gallery pages.

The gallery generates responsive WebP covers and mobile header artwork in `apps/gallery/public/previews/` during dev startup and builds. Edit the originals in `apps/gallery/public/gallery/`. The build and Next.js share [the preview widths](apps/gallery/preview-widths.json). The details dialog uses the original cover.

A clean build needs access to Google Fonts. Visitors load the fonts from the site itself. [Font notices](apps/gallery/public/font-licenses.txt) ship with the export. The offline Between Worlds page embeds the same exported font files.

The standalone Vite builds use local Fontsource assets. The gallery export adds font rules to Forma and Phase Shift so they reuse the same cacheable DM Sans assets as the dashboard. The offline story embeds the Vite entry, artwork and exported gallery fonts in one HTML file.

## Add a work

Use a unique slug for each page. The gallery, switcher and comparison tool read the same [catalog](apps/gallery/app/catalog.ts). The dashboard only loads thumbnail images until someone opens a work.

Supply `stack` and `tests` as string arrays for the technologies and test tools used. The grid highlights the first two technologies. The home grid and full-screen tour start with the featured routes in [catalog.ts](apps/gallery/app/catalog.ts), followed by the remaining titles in alphabetical order. List view, search, categories and saved sites use alphabetical order throughout. For the collection label, set an optional stable `accession` such as `VG-004` and a one-sentence `caption`. Use `S-` for sample numbers. Captions appear in list view. A live entry with a `reading` gets a book icon that opens the curatorial note. Clicking its cover still goes directly to the work. In a note or sample preview, use the previous and next buttons or the left and right arrow keys to browse the current results. Escape returns focus to the entry that opened the viewer.

### React and Next.js

Use [Between Worlds](sites/in-motion) as a template for a React workspace under `sites/<slug>`. Add the package to the [gallery dependencies](apps/gallery/package.json) with `workspace:*` and run `pnpm install`. Import its component in `apps/gallery/app/sites/<slug>/page.tsx` and add the route to `nativeSites` in the catalog. For Tailwind utilities, include the work's source path in [gallery.css](apps/gallery/app/gallery.css). Disable prefetch on links to works. Clean up animation frames, media and listeners when leaving a page. The [shared layout](apps/gallery/app/sites/layout.tsx) places a single toggle in the top-right corner of each full-screen work. The panel lists the works in tour order. Choosing a title or clicking a navigation arrow closes the panel. With focus on the gallery controls or page background, press `?` to toggle the panel, `←` or `→` to change works, and `Esc` to collapse it. Each work keeps its own keyboard controls.

### Plain HTML and Vite

For plain HTML, put a file or a directory with an `index.html` under [apps/gallery/works](apps/gallery/works). Use relative URLs such as `./images/moon.webp`.

For a separate build, follow [Forma](sites/forma). Create a private workspace at `sites/<name>` named `@static/<name>` with a build script producing `dist/index.html` and its assets. Include the same `clean` script as Forma so Turbo can remove obsolete files before restoring a cached build. Keep `base: "./"` in the Vite config. Use hash routing or configure client-side routes for the deployment path. Register the workspace from the repository root.

```sh
pnpm --filter @vibe-gallery/gallery add '@static/<name>@workspace:*'
```

The [staging script](apps/gallery/stage-works.mjs) copies each declared static package to `/works/<name>/`. The directories `apps/gallery/public/works` and `apps/gallery/public/in-motion` are generated. Staging skips dotfiles and checks existing files against `apps/gallery/.staged-files.json`. If it reports manual changes, move the files to their source directories before retrying. If the record is missing, move the generated directories aside and review their contents before discarding them. Store original files in the source folders above or [Between Worlds’ public directory](sites/in-motion/public).

The build discovers both formats and generates a gallery page around the original document. The iframe separates styles and scripts. Only publish reviewed code. Files in `public/` are public and run on the gallery's origin. Keep credentials and untrusted uploads outside this directory.

When switching between framed works, the [viewer](apps/gallery/app/work-frame.tsx) keeps the previous work visible with input disabled while the new one loads. Works ready within 500 ms skip the loading screen. Otherwise, the loading screen stays visible for at least 300 ms, including its fade-in. Once that minimum has elapsed, the work appears as soon as it is ready. If a work needs to decode an essential image after the document loads, keep `#root` inert until the image or its fallback is ready, as Noma does.

For a readable URL, thumbnail or custom category, add an entry to [work-details.json](apps/gallery/app/work-details.json) keyed by the original URL. Encode special characters in that key. A folder uses `/works/<name>/index.html`.

Set `themeColor` to the work’s opening background color. Mobile browsers can extend the outer page’s color behind their controls. The iframe stays inside the safe area. Works without a color use the gallery’s light or dark background.

```json
{
  "/works/Star%20Map.html": {
    "slug": "star-map",
    "themeColor": "#070f1c",
    "name": "Star Map",
    "category": "Experimental",
    "cover": "/gallery/star-map.webp",
    "keywords": "astronomy stars 星空"
  }
}
```

Restart the dev server after adding files and rebuild before publishing. Check the work at `/sites/star-map/`.

## Deploy

Use one Vercel project with the repository root as its Root Directory. [vercel.json](vercel.json) runs `pnpm build` and publishes only `apps/gallery/out`. The project uses the static preset with no SSR, ISR or Vercel Microfrontends. Keep the pnpm lockfile in version control for package manager detection. The static host must serve the export at the root and preserve relative asset URLs. The build also generates `apps/gallery/dist/index.html`, a self-contained offline edition of Between Worlds with its artwork, fonts and font licenses.
