# Vibe Gallery

A Next.js App Router gallery with independent, full-page works. Search titles, tags, categories, accession numbers and curatorial notes with **⌘K** or **Ctrl+K**. The dashboard remembers saved sites, layout and sample visibility in your browser. Switch to **List view** to see accession numbers, categories and captions. Turn off **Show samples** to hide the nine preview-only cards.

- `/sites/in-motion/` is a React portfolio with three Canvas worlds. Use 1–3 to stay in a scene and Auto to resume touring.
- `/sites/phase-shift/` is a React synthesizer. Press Play to start audio and adjust the rate, depth and mix.
- `/sites/forma/` runs a standalone HTML work. Drag the sculpture or change the object and background.
- `/compare/` pairs two live works. The URL records the selection, so a comparison can be shared.

## Develop and test

Use Node.js 26 and npm at the repository root. Run `npm ci`, then `npm run dev` and open [localhost:3000](http://localhost:3000). The application lives in [apps/in-motion](apps/in-motion).

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

Playwright starts a local preview of the built site. Set `GALLERY_URL` to run against an existing deployment. For manual checks, run `npm run preview`.

## Gallery UI

The gallery pairs Golden Crane artwork with the D4 SVG wordmark. Open **Appearance** with the sun or moon at the right end of the toolbar to choose Light, Dark or System. The browser remembers the color mode for the dashboard, previews and comparison view. Each work keeps its own colors.

The dashboard, comparison page and switcher use Tailwind CSS v4 and shadcn/ui with Base UI (`base-nova`). Install components from `apps/in-motion` with the official CLI, for example `npx shadcn add tooltip`. Keep the CLI files in `components/ui` unchanged. Apply local styles with `className` and theme variables in [gallery.css](apps/in-motion/app/gallery.css).

Use `.gallery-ui` on gallery containers and portaled content such as dialogs. The gallery skips global Tailwind Preflight so each work keeps its own browser defaults.

### Fonts

[RootLayout](apps/in-motion/app/layout.tsx) loads the variable families through `next/font/google`. Use `var(--font-dm-sans)` for interface text and `var(--font-newsreader)` for editorial text. Newsreader includes true italics. Reuse these variables in new works and check `next/font` before adding a font dependency.

A clean build needs access to Google Fonts. Visitors load the fonts from the site itself. [Font notices](apps/in-motion/public/font-licenses.txt) ship with the export. The offline In Motion page embeds the same exported font files.

Forma runs in a separate HTML document. The build embeds DM Sans into its exported stylesheet. Opening the original HTML directly or through `next dev` uses the local font stack. Use `npm run preview` after building to check the exported version.

## Add a work

Use a unique slug for each page. The gallery, switcher and comparison tool read the same [catalog](apps/in-motion/app/catalog.ts). The dashboard only loads thumbnail images until someone opens a work.

For the collection label, set an optional stable `accession` such as `VG-004` and a one-sentence `caption`. Use `S-` for sample numbers. Captions appear in list view. A live entry with a `reading` gets a book icon that opens the curatorial note. Clicking its cover still goes directly to the work. In a note or sample preview, use the previous and next buttons or the left and right arrow keys to browse the current results. Escape returns focus to the entry that opened the viewer.

### React and Next.js

Create `apps/in-motion/app/sites/<slug>/page.tsx` and add the page to `nativeSites` in the catalog. Keep the page's fonts, client components and CSS Modules beside it. Clean up animation frames, media and listeners when leaving a page. The [shared layout](apps/in-motion/app/sites/layout.tsx) supplies the collapsible navigation.

### Plain HTML and Vite

Put a single HTML file or a folder containing `index.html` under [public/works](apps/in-motion/public/works). Keep relative asset paths such as `./images/moon.webp`. For Vite, run `npx vite build --base=./` in the standalone project and copy the **contents** of its build output into `public/works/<name>/`. If the project uses client-side routing, use hash routes or configure the router for its deployment path.

The build discovers both formats and generates a gallery page around the original document. The iframe separates styles and scripts. Only publish reviewed code. Files in `public/` are public and run on the gallery's origin. Keep credentials and untrusted uploads outside this directory.

For a readable URL, thumbnail or custom category, add an entry to [work-details.json](apps/in-motion/app/work-details.json) keyed by the original URL. Encode special characters in that key. A folder uses `/works/<name>/index.html`.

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

Run `npm run build`, then `vercel deploy apps/in-motion/out --project vibe-gallery --prod`. The static host must serve the export at the root and preserve relative asset URLs. The separate [offline edition](apps/in-motion/dist/index.html) bundles In Motion alone with its artwork, fonts and font licenses.
