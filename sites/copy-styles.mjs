// Keep CSS alongside the compiled modules so Next can scope CSS Modules.
import { copyFileSync, globSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

for (const file of globSync("**/*.css", { cwd: "src" })) {
  const target = join("dist", file);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join("src", file), target);
}
