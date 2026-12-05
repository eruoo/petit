import { catalogIdsByDomain, collectibleExploreIds } from "~/generated/catalog-manifest";
import { catalogDomains, type CatalogDomain } from "#shared/routes";

export interface CollectibleSection {
  key: CatalogDomain;
  label: string;
  path: string;
  ids: readonly string[];
}

export const collectibleSections: readonly CollectibleSection[] = catalogDomains.map((def) => ({
  key: def.domain,
  label: def.domain === "explore" ? "露卡果实" : def.label,
  path: def.path,
  ids: def.domain === "explore" ? collectibleExploreIds : (catalogIdsByDomain[def.domain] ?? []),
}));

export const allCollectibleIds: readonly string[] = collectibleSections.flatMap((sec) => sec.ids);
