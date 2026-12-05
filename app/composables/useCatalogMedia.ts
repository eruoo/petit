import { mediaUrlById } from "~/generated/catalog-manifest";

export function useCatalogMedia() {
  const config = useRuntimeConfig();
  const baseUrl = String(config.public.mediaBaseUrl ?? "").replace(/\/$/u, "");

  function resolveIconUrl(iconId: string | null | undefined): string | null {
    if (!iconId) return null;
    const localPath = mediaUrlById[iconId];
    if (!localPath) return null;
    return baseUrl ? `${baseUrl}${localPath}` : localPath;
  }

  return { resolveIconUrl };
}
