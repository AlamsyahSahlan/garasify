/** Path media di database: "/demo/..." berada di folder public; selain itu relatif terhadap ./data. */
export function urlMedia(path: string | null | undefined): string {
  if (!path) return "";
  if (path.startsWith("/")) return path;
  return `/api/media/${path.replace(/^media\//, "")}`;
}
