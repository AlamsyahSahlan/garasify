/** Path media di database: "/demo/..." berada di folder public; selain itu relatif terhadap ./data. Nama berkas di-encode (spasi, huruf non-Latin). */
export function urlMedia(path: string | null | undefined): string {
  if (!path) return "";
  if (path.startsWith("/")) return path;
  return `/api/media/${path.replace(/^media\//, "").split("/").map(encodeURIComponent).join("/")}`;
}
