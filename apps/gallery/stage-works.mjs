// Both destinations are generated. Source documents live in works/ and sites/.
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";
import manifest from "./package.json" with { type: "json" };

process.chdir(import.meta.dirname);
const documents = "public/works";
const assets = "public/in-motion";
const bundles = [];
for (const [name, version] of Object.entries(manifest.dependencies)) {
  if (!name.startsWith("@static/") || !version.startsWith("workspace:"))
    continue;
  const slug = name.slice("@static/".length);
  const source = new URL(
    "./dist/",
    import.meta.resolve(name + "/package.json"),
  );
  if (!existsSync(new URL("index.html", source))) {
    throw new Error(
      `Missing dist/index.html for ${name}. Build from the repository root.`,
    );
  }
  if (existsSync(join("works", slug))) {
    throw new Error(`Duplicate static work at /works/${slug}/`);
  }
  bundles.push({ source, slug });
}

// A directory marker alone cannot detect artwork added after the last build.
// Record generated files outside public and check both trees before replacing either.
const record = ".staged-files.json";
const previous = new Map(
  existsSync(record) ? JSON.parse(readFileSync(record, "utf8")) : [],
);
const targets = [assets, documents];

function inventory(root, paths = targets, files = new Map()) {
  for (const path of paths) {
    const file = join(root, path);
    const stat = lstatSync(file, { throwIfNoEntry: false });
    if (!stat) continue;
    if (stat.isDirectory()) {
      inventory(
        root,
        readdirSync(file).map((child) => join(path, child)),
        files,
      );
    } else if (stat.isFile()) {
      files.set(
        path,
        createHash("sha256").update(readFileSync(file)).digest("hex"),
      );
    } else {
      throw new Error(`Unsupported file in staged works: ${file}`);
    }
  }
  return files;
}

for (const [file, hash] of inventory(".")) {
  if (previous.get(file) !== hash) {
    const source = file.startsWith(assets)
      ? "../../sites/in-motion/public"
      : "works";
    throw new Error(
      `Refusing to replace ${file}. Move your original to ${source}/ first.`,
    );
  }
}

const pending = mkdtempSync(".stage-");
const options = {
  recursive: true,
  filter: (src) => !basename(src).startsWith("."),
};
try {
  cpSync("../../sites/in-motion/public", join(pending, assets), options);
  cpSync("works", join(pending, documents), options);
  for (const { source, slug } of bundles) {
    cpSync(source, join(pending, documents, slug), options);
  }
  const generated = inventory(pending);
  mkdirSync("public", { recursive: true });
  for (const target of targets) {
    rmSync(target, { recursive: true, force: true });
    renameSync(join(pending, target), target);
  }
  writeFileSync(record, JSON.stringify([...generated]));
} finally {
  rmSync(pending, { recursive: true, force: true });
}
