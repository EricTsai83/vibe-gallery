import { defineConfig } from "@playwright/test";
import { pullRequestSpecs } from "./scripts/browser-scope";

const baseURL = process.env.GALLERY_URL || "http://127.0.0.1:43912";
export default defineConfig({
  testDir: "./tests/browser",
  testMatch: pullRequestSpecs(process.env.GALLERY_PR_BASE),
  use: { baseURL, contextOptions: { reducedMotion: "reduce" } },
  projects: [
    {
      name: "desktop",
      use: { browserName: "chromium", viewport: { width: 1440, height: 900 } },
    },
    {
      name: "mobile",
      use: {
        browserName: "webkit",
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: process.env.GALLERY_URL
    ? undefined
    : {
        command: "pnpm preview --listen tcp://127.0.0.1:43912",
        url: baseURL,
      },
});
