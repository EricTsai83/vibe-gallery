// Refresh the four checked-in posters after changing the WebGL scene.
// A normal site build does not require an installed browser or GPU.
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { build } from "vite";

const bundle = await build({
  configFile: false,
  build: {
    write: false,
    lib: { entry: "src/orbit/index.ts", name: "Noma", formats: ["iife"] },
  },
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route("http://noma.test/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/")
      return route.fulfill({ contentType: "text/html", body: "<body></body>" });
    return route.fulfill({ path: resolve("public", "." + pathname) });
  });
  await page.goto("http://noma.test/");
  await page.addScriptTag({ content: bundle[0].output[0].code });
  for (const model of ["chair", "table", "lamp", "sofa"]) {
    const png = await page.evaluate(async (model) => {
      const canvas = document.createElement("canvas");
      canvas.style.cssText = "width:360px;height:360px";
      document.body.append(canvas);
      const orbit = window.Noma.createOrbit(canvas, model);
      if (!orbit) throw Error("WebGL 2 required to render " + model);
      // Capture the first draw before the next animation frame advances time.
      await new Promise((done, fail) => {
        const timeout = setTimeout(
          () => fail(Error("Failed to render " + model)),
          10000,
        );
        const observer = new MutationObserver(() => {
          if (canvas.style.opacity !== "1") return;
          clearTimeout(timeout);
          observer.disconnect();
          done();
        });
        observer.observe(canvas, {
          attributes: true,
          attributeFilter: ["style"],
        });
        orbit.move(0, 0);
      });
      const data = canvas.toDataURL().split(",")[1];
      orbit.dispose();
      canvas.remove();
      return data;
    }, model);
    await sharp(Buffer.from(png, "base64"))
      .avif({ quality: 66, effort: 6 })
      .toFile("public/" + model + "-still.avif");
  }
} finally {
  await browser.close();
}
