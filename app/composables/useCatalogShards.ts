import { ref, shallowRef, type Ref, type ShallowRef } from "vue";
import { entityPinyinMap } from "~/generated/catalog-links";
import { catalogShards } from "~/generated/catalog-manifest";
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

function createShardLoader<T>(options: {
  url: string;
  cache: ShallowRef<T | null>;
  empty: T;
  normalize: (raw: unknown) => T;
  loading?: Ref<boolean>;
  onLoaded?: (value: T) => void;
}): () => Promise<T> {
  let inflight: Promise<T> | null = null;
  return async () => {
    if (options.cache.value !== null) return options.cache.value;
    if (!import.meta.client) return options.empty;
    if (!inflight) {
      if (options.loading) options.loading.value = true;
      inflight = $fetch<unknown>(options.url)
        .then((raw) => {
          const normalized = options.normalize(raw);
          options.cache.value = normalized;
          options.onLoaded?.(normalized);
          return normalized;
        })
        .catch(() => {
          inflight = null;
          return options.empty;
        })
        .finally(() => {
          if (options.loading) options.loading.value = false;
        });
    }
    return inflight;
  };
}

const loadFurnitureShard = createShardLoader<readonly FurnitureEntity[]>({
  url: catalogShards.furniture,
  cache: furnitureItems,
  empty: [],
  loading: loadingFurniture,
  normalize: (raw) => (Array.isArray(raw) ? (raw as FurnitureEntity[]) : []),
});

const loadOutfitsShard = createShardLoader<readonly OutfitEntity[]>({
  url: catalogShards.outfits,
  cache: outfitsItems,
  empty: [],
  loading: loadingOutfits,
  normalize: (raw) => (Array.isArray(raw) ? (raw as OutfitEntity[]) : []),
});

const loadSearchIndexShard = createShardLoader<readonly SearchIndexEntry[]>({
  url: catalogShards.searchIndex,
  cache: searchIndexItems,
  empty: [],
  normalize: (raw) => (Array.isArray(raw) ? (raw as SearchIndexEntry[]) : []),
  onLoaded: (list) => {
    const merged: Record<string, { pinyin: string; initials: string }> = {
      ...entityPinyinMap,
    };
    for (const entry of list) {
      merged[entry.id] = { pinyin: entry.pinyin, initials: entry.initials };
    }
    fullPinyinMap.value = merged;
  },
});

const loadRelationsShard = createShardLoader<Readonly<Record<string, EntityRelations>>>({
  url: catalogShards.relations,
  cache: relationsMap,
  empty: {},
  normalize: (raw) =>
    raw && typeof raw === "object" ? (raw as Record<string, EntityRelations>) : {},
});

export function useCatalogShards() {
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
