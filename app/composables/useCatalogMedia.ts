export function useCatalogMedia() {
  const config = useRuntimeConfig();
  const baseUrl = String(config.public.mediaBaseUrl ?? "").replace(/\/$/u, "");

  function resolveIconUrl(iconId: string | null | undefined): string | null {
    if (!iconId || !iconId.startsWith("media-")) return null;
    const localPath = `/media/${iconId.slice(6)}.webp`;
    return baseUrl ? `${baseUrl}${localPath}` : localPath;
  }

  return { resolveIconUrl };
}
