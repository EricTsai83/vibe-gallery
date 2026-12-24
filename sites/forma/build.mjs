import { copyFileSync, rmSync } from "node:fs";
import { build } from "esbuild";

rmSync("dist", { recursive: true, force: true });
await build({
  entryPoints: ["src/objects.js", "src/style.css"],
  outdir: "dist",
  minify: true,
  bundle: true,
});
copyFileSync("src/index.html", "dist/index.html");
