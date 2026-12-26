# Vibe Gallery

A Next.js App Router gallery with independent, full-page works. Search titles, tags, categories, accession numbers and curatorial notes with **⌘K** or **Ctrl+K**. The dashboard remembers saved sites, layout and sample visibility in your browser. Switch to **List view** to see accession numbers, categories and captions. Turn off **Show samples** to hide the nine preview-only cards.

| Work | Built with | Tested with |
| --- | --- | --- |
| [Between Worlds](sites/in-motion) | Next.js, React, TypeScript, Tailwind CSS, Canvas 2D | Node.js test runner, Playwright |
| [Phase Shift](sites/phase-shift) | Vite, TypeScript, Canvas 2D | Vitest, Playwright |
| [Forma](sites/forma) | HTML, CSS, JavaScript, WebGL 2, Canvas 2D, esbuild | Playwright |

Search by technology or test tool, open the book icon on a card for full details, or compare two stacks alongside their works. Grid cards for samples say **Preview only**. Their categories remain available in list view and in the Category filter.

- `/sites/in-motion/` tells an interactive story in three scenes, from a moonlit lake through a neon city to a forest. Between Worlds keeps its original In Motion address and search alias. Choose 1–3 to pin a world, copy its link (such as `?scene=fantasy`), or select Auto to resume touring.
- `/sites/phase-shift/` draws a field of moving particles. Choose Drift, Orbit or Still, then adjust Rate for speed, Depth for wave height and Mix for the strength of the ripples. A zero rate or the system’s reduced motion setting holds the wave still.
- `/sites/forma/` exhibits three chrome sculptures. Watch the strand draw itself, then choose Next object to reshape it or Objects to select a piece. Drag in two axes, use arrow keys on the canvas or choose Spin. Change the backdrop to see the reflections shift. Reduced motion skips the entrance, drift and transitions. Canvas 2D provides an interactive fallback when WebGL 2 is unavailable.
- `/compare/` pairs two live works. The URL records the selection, so a comparison can be shared.

## Develop and test

Use Node.js 26 and pnpm 10.33.4 from the repository root. Run `pnpm install --frozen-lockfile`, then `pnpm dev` and open [localhost:3000](http://localhost:3000).

The [Next.js gallery](apps/gallery) and [works](sites) share a pnpm workspace. Turborepo follows the gallery's workspace dependencies and builds the works in parallel. Next.js then renders the gallery and all work routes into one static export. React works share the gallery runtime. Standalone documents run in iframes.

- Run `pnpm build` from the root for a complete release. Each selected workspace runs its uncached clean task before building or restoring cached files. Four clean tasks still run when all four builds hit the cache.
- Inspect the build graph with `pnpm exec turbo run build --filter=@vibe-gallery/gallery --dry`. For local debugging of one work, use `pnpm exec turbo run build --filter=@static/forma`.
- Changing a work invalidates its build and the final gallery export. Other work builds can reuse the cache. A fresh runner without a restored cache builds everything. No remote cache credentials are required.
- In development the React packages use their TypeScript sources. Restart `pnpm dev` after editing standalone works or Between Worlds’ public assets to refresh their staged copies.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium webkit
pnpm test:e2e
```

The CI workflow runs these checks on pull requests to main and pushes to main. The root test command covers both Node.js tests and the Vitest suite. Playwright starts a local preview of the built site. Set `GALLERY_URL` to run against an existing deployment. For manual checks, run `pnpm preview`.

## Gallery UI

The gallery pairs Golden Crane artwork with the D4 SVG wordmark. Open **Appearance** with the sun or moon at the right end of the toolbar to choose Light, Dark or System. The browser remembers the color mode for the dashboard, previews and comparison view. Each work keeps its own colors.

The dashboard, comparison page and switcher use Tailwind CSS v4 and shadcn/ui with Base UI (`base-nova`). Install components from `apps/gallery` with the official CLI, for example `pnpm exec shadcn add tooltip`. Keep the CLI files in `components/ui` unchanged. Apply local styles with `className` and theme variables in [gallery.css](apps/gallery/app/gallery.css).

Use `.gallery-ui` on gallery containers and portaled content such as dialogs. The gallery skips global Tailwind Preflight so each work keeps its own browser defaults.

### Fonts

[RootLayout](apps/gallery/app/layout.tsx) loads the variable families through `next/font/google`. Use `var(--font-dm-sans)` for interface text and `var(--font-newsreader)` for editorial text. Newsreader includes true italics. Reuse these variables in new works and check `next/font` before adding a font dependency.

A clean build needs access to Google Fonts. Visitors load the fonts from the site itself. [Font notices](apps/gallery/public/font-licenses.txt) ship with the export. The offline Between Worlds page embeds the same exported font files.

Forma and Phase Shift run in separate documents. The build adds font rules to each exported HTML file that reference the same cacheable DM Sans assets as the gallery. Opening the original HTML directly or through `next dev` uses the local font stack. Use `pnpm preview` after building to check the exported version.

## Add a work

Use a unique slug for each page. The gallery, switcher and comparison tool read the same [catalog](apps/gallery/app/catalog.ts). The dashboard only loads thumbnail images until someone opens a work.

Supply `stack` and `tests` as string arrays for the technologies and test tools used. The grid highlights the first two technologies. Numbered works appear in accession order before unnumbered works. For the collection label, set an optional stable `accession` such as `VG-004` and a one-sentence `caption`. Use `S-` for sample numbers. Captions appear in list view. A live entry with a `reading` gets a book icon that opens the curatorial note. Clicking its cover still goes directly to the work. In a note or sample preview, use the previous and next buttons or the left and right arrow keys to browse the current results. Escape returns focus to the entry that opened the viewer.

### React and Next.js

Use [Between Worlds](sites/in-motion) as a template for a React workspace under `sites/<slug>`. Add the package to the [gallery dependencies](apps/gallery/package.json) with `workspace:*` and run `pnpm install`. Import its component in `apps/gallery/app/sites/<slug>/page.tsx` and add the route to `nativeSites` in the catalog. For Tailwind utilities, include the work's source path in [gallery.css](apps/gallery/app/gallery.css). Disable prefetch on links to works. Clean up animation frames, media and listeners when leaving a page. The [shared layout](apps/gallery/app/sites/layout.tsx) supplies the collapsible navigation.

### Plain HTML and Vite

For plain HTML, put a file or a directory with an `index.html` under [apps/gallery/works](apps/gallery/works). Use relative URLs such as `./images/moon.webp`.

For a separate build, follow [Forma](sites/forma). Create a private workspace at `sites/<name>` named `@static/<name>` with a build script producing `dist/index.html` and its assets. Include the same `clean` script as Forma so Turbo can remove obsolete files before restoring a cached build. See [Phase Shift](sites/phase-shift) for the Vite setup. For Vite, use `vite build --base=./`. Use hash routing or configure client-side routes for the deployment path. Register the workspace from the repository root.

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
