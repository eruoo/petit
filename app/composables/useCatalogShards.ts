import { ref, shallowRef } from "vue";
import { catalogShards } from "~/generated/catalog-manifest";
import { entityPinyinMap } from "~/generated/catalog-links";
import type {
  EntityRelations,
  FurnitureEntity,
  OutfitEntity,
  SearchIndexEntry,
} from "#shared/catalog/schema";

const furnitureItems = shallowRef<readonly FurnitureEntity[] | null>(null);
const outfitsItems = shallowRef<readonly OutfitEntity[] | null>(null);
const searchIndexItems = shallowRef<readonly SearchIndexEntry[] | null>(null);
const relationsMap = shallowRef<Readonly<Record<string, EntityRelations>> | null>(null);
const fullPinyinMap =
  shallowRef<Readonly<Record<string, { pinyin: string; initials: string }>>>(entityPinyinMap);

const loadingFurniture = ref(false);
const loadingOutfits = ref(false);

let furniturePromise: Promise<readonly FurnitureEntity[]> | null = null;
let outfitsPromise: Promise<readonly OutfitEntity[]> | null = null;
let searchIndexPromise: Promise<readonly SearchIndexEntry[]> | null = null;
let relationsPromise: Promise<Readonly<Record<string, EntityRelations>>> | null = null;

export function useCatalogShards() {
  async function loadFurnitureShard(): Promise<readonly FurnitureEntity[]> {
    if (furnitureItems.value) return furnitureItems.value;
    if (!import.meta.client || !catalogShards.domains.furniture) return [];
    if (!furniturePromise) {
      loadingFurniture.value = true;
      furniturePromise = $fetch<FurnitureEntity[]>(catalogShards.domains.furniture)
        .then((data) => {
          const list = Array.isArray(data) ? data : [];
          furnitureItems.value = list;
          return list;
        })
        .catch(() => {
          furniturePromise = null;
          return [];
        })
        .finally(() => {
          loadingFurniture.value = false;
        });
    }
    return furniturePromise;
  }

  async function loadOutfitsShard(): Promise<readonly OutfitEntity[]> {
    if (outfitsItems.value) return outfitsItems.value;
    if (!import.meta.client || !catalogShards.domains.outfits) return [];
    if (!outfitsPromise) {
      loadingOutfits.value = true;
      outfitsPromise = $fetch<OutfitEntity[]>(catalogShards.domains.outfits)
        .then((data) => {
          const list = Array.isArray(data) ? data : [];
          outfitsItems.value = list;
          return list;
        })
        .catch(() => {
          outfitsPromise = null;
          return [];
        })
        .finally(() => {
          loadingOutfits.value = false;
        });
    }
    return outfitsPromise;
  }

  async function loadSearchIndexShard(): Promise<readonly SearchIndexEntry[]> {
    if (searchIndexItems.value) return searchIndexItems.value;
    if (!import.meta.client) return [];
    if (!searchIndexPromise) {
      searchIndexPromise = $fetch<SearchIndexEntry[]>(catalogShards.searchIndex)
        .then((data) => {
          const list = Array.isArray(data) ? data : [];
          searchIndexItems.value = list;
          const merged: Record<string, { pinyin: string; initials: string }> = {
            ...entityPinyinMap,
          };
          for (const entry of list) {
            merged[entry.id] = { pinyin: entry.pinyin, initials: entry.initials };
          }
          fullPinyinMap.value = merged;
          return list;
        })
        .catch(() => {
          searchIndexPromise = null;
          return [];
        });
    }
    return searchIndexPromise;
  }

  async function loadRelationsShard(): Promise<Readonly<Record<string, EntityRelations>>> {
    if (relationsMap.value) return relationsMap.value;
    if (!import.meta.client) return {};
    if (!relationsPromise) {
      relationsPromise = $fetch<Record<string, EntityRelations>>(catalogShards.relations)
        .then((data) => {
          const map = data && typeof data === "object" ? data : {};
          relationsMap.value = map;
          return map;
        })
        .catch(() => {
          relationsPromise = null;
          return {};
        });
    }
    return relationsPromise;
  }

  return {
    furnitureItems,
    outfitsItems,
    searchIndexItems,
    relationsMap,
    fullPinyinMap,
    loadingFurniture,
    loadingOutfits,
    loadFurnitureShard,
    loadOutfitsShard,
    loadSearchIndexShard,
    loadRelationsShard,
  };
}
