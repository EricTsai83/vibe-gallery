# Yuki Mori

A standalone React portfolio with a day and night illustration, a work viewer and print requests by email.

## Run locally

With Node.js 26 and pnpm 10, run `pnpm install` and `pnpm dev` in this folder. Run `pnpm typecheck` and `pnpm build` before publishing. Deploy the full contents of `dist/`.

## Make it yours

- Edit the artist details, contact address, price and work list in [src/content.ts](src/content.ts). Replace the sample email before publishing. The shop opens an email draft and takes no payments.
- Put square artwork in [public](public). Give each work a distinct image path such as `./cover.webp`. The list order controls browsing and the print menu. Keep at least one work. Choose `poster`, `book`, `record` or `postcard` for the preview style.
- Change the page title in [index.html](index.html) and the drawn logo and wordmark in [src/lettering.tsx](src/lettering.tsx). The visible lettering is SVG artwork.
- Replace the two landscape and two portrait studio images together. Keep matching compositions for day and night so the fade stays aligned. [src/studio.tsx](src/studio.tsx) selects the images and [src/studio.css](src/studio.css) positions the title. The About illustration uses `public/hero.webp`.
