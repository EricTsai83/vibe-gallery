export function sceneLink(href: string, id?: string) {
  const url = new URL(href);
  if (id) url.searchParams.set("scene", id);
  else url.searchParams.delete("scene");
  return url.href;
}
