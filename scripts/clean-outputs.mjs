// Turbo restores cached files on top of existing outputs. Run this uncached
// task in each selected package, including for dev and filtered builds.
import { rmSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const workspace = relative(root, process.cwd()).replaceAll("\\", "/");
if (workspace === "apps/gallery") {
  rmSync("out", { recursive: true, force: true });
} else if (/^sites\/[^/]+$/.test(workspace)) {
  rmSync("dist", { recursive: true, force: true });
} else {
  throw new Error("Run clean inside a gallery or site workspace");
}
