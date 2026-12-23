# Vibe Gallery

An interactive gallery built with Next.js App Router, React, TypeScript and Tailwind CSS. The Next.js app lives in the existing [In Motion workspace](apps/in-motion).

## Run locally

Use Node.js 26 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Run `npm run lint`, `npm run typecheck` and `npm test` to check the code.

## In Motion

The homepage follows a traveler through three worlds. Paddle across a moonlit lake in **Ink Wash**, run through the city in **Tech**, and feed a white stag in **Fantasy**.

Use **1**, **2** and **3** to stay in a scene. Choose **Auto** to resume the tour. Tap the lake to make ripples or the mist to part it. Visitors who prefer reduced motion start with the animation paused.

## Build and preview

```sh
npm run build
npm run preview
```

- Deploy `apps/in-motion/out/` at the root of a static host. The preview command serves this directory.
- Open `apps/in-motion/dist/index.html` directly for an offline copy of In Motion. The build bundles the same React page with its artwork, animation, styles, fonts and font licenses. External links need a connection.

To publish from the repository root using the Vercel CLI, run `npm run build` followed by `vercel deploy apps/in-motion/out --project vibe-gallery --prod`. Only the static export is deployed.

To build this workspace alone, run `npm run build --workspace @vibe-gallery/in-motion`.

## Add a plain HTML work

Place a reviewed, static work in [public/works](apps/in-motion/public/works). Choose either layout.

- For a self-contained file, use `works/Star Map.html`.
- For a project with assets, use `works/Star Map/index.html` alongside its CSS, scripts, images and audio. Use relative paths such as `./style.css` or `./images/moon.webp`.

The homepage lists each entry by its file or folder name after the four featured links in **Selected work**. Use the previous arrow from the first item to reach the last one. The full-page link opens the original work with its own styles and scripts. No React or Tailwind conversion is required.

Run `npm run build` and `npm run preview` to check the gallery, then redeploy the contents of `apps/in-motion/out/`. Preserve explicit HTML URLs so nested assets resolve correctly. The single-file offline edition only includes In Motion and its external featured links.

Everything under `public/` is published. Review AI-generated code and third-party scripts before adding them. They run on the gallery's origin. Keep secrets, private files and untrusted submissions outside this directory.

## Add a Next.js page

Create `apps/in-motion/app/<slug>/page.tsx` for a new URL. The `(in-motion)` route group keeps the current artwork at `/`. Put each page's media in `public/<slug>/` and keep its styles and interactive components next to its page. Import page-specific animation code there so it stays out of the shared layout.

Use Server Components for static content and client components for browser interactions. In Motion uses Tailwind for layout, scoped CSS for scene transitions and responsive masks, and Canvas for frame-by-frame drawing. Its offline build only includes the homepage.
