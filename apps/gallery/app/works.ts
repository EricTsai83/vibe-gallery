import { readdirSync } from "node:fs";
import { join } from "node:path";

export type Project = [name: string, description: string, href: string];

// Only top-level HTML files and one index per folder are gallery entries.
// Other files stay beside the artwork so relative URLs continue to work.
export function htmlProjects(directory: string): Project[] {
  const projects: Project[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const { name } = entry;
    if (name.startsWith(".")) continue;
    const url = "/works/" + encodeURIComponent(name);
    if (entry.isFile() && /\.html$/i.test(name)) {
      projects.push([name.slice(0, -5), "HTML", url]);
    } else if (
      entry.isDirectory() &&
      readdirSync(join(directory, name), { withFileTypes: true }).some(
        (file) => file.name === "index.html" && file.isFile(),
      )
    ) {
      projects.push([name, "HTML", url + "/index.html"]);
    }
  }
  return projects.sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }));
}
