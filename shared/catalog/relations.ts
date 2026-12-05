import { getEntityCanonicalPath } from "../routes.ts";
import type {
  CatalogEntity,
  EntityLinkSummary,
  EntityRelations,
  IngredientTag,
  RecipeEntity,
} from "./schema.ts";

function toSummary(
  entity: CatalogEntity,
  extra?: { viaTag?: string; quantity?: number },
): EntityLinkSummary {
  return {
    id: entity.id,
    slug: entity.slug,
    domain: entity.domain,
    name: entity.name,
    path: getEntityCanonicalPath(entity.domain, entity.slug),
    ...(extra?.viaTag ? { viaTag: extra.viaTag } : {}),
    ...(extra?.quantity ? { quantity: extra.quantity } : {}),
  };
}

function emptyRelations(): EntityRelations {
  return {
    usedInRecipesDirect: [],
    usedInRecipesByTag: [],
    giftedToNeighbors: [],
    secretRecipesFromNeighbor: [],
    usedInFurnitureCraft: [],
    sameSetItems: [],
  };
}

function pushUnique(list: EntityLinkSummary[], entry: EntityLinkSummary): void {
  const key = `${entry.id}::${entry.viaTag ?? ""}`;
  if (!list.some((item) => `${item.id}::${item.viaTag ?? ""}` === key)) {
    list.push(entry);
  }
}

export function hasAnyRelation(rel: EntityRelations | null | undefined): boolean {
  if (!rel) return false;
  return (
    rel.usedInRecipesDirect.length > 0 ||
    rel.usedInRecipesByTag.length > 0 ||
    rel.giftedToNeighbors.length > 0 ||
    rel.secretRecipesFromNeighbor.length > 0 ||
    rel.usedInFurnitureCraft.length > 0 ||
    rel.sameSetItems.length > 0
  );
}

export function resolveEntityCrossLinks(allEntities: readonly CatalogEntity[]): void {
  const targetsByName = new Map<string, CatalogEntity>();
  for (const entity of allEntities) {
    if (entity.domain === "flora" || entity.domain === "creatures") {
      if (!targetsByName.has(entity.name)) {
        targetsByName.set(entity.name, entity);
      }
      for (const alias of entity.aliases) {
        if (!targetsByName.has(alias)) {
          targetsByName.set(alias, entity);
        }
      }
      if (entity.domain === "flora") {
        for (const variant of entity.variants) {
          if (!targetsByName.has(variant.name)) {
            targetsByName.set(variant.name, entity);
          }
        }
      }
    }
  }

  for (const entity of allEntities) {
    if (entity.domain === "recipes") {
      for (const slot of entity.ingredients) {
        if (slot.kind === "entity" && !slot.ref) {
          const matched = targetsByName.get(slot.label);
          if (matched) slot.ref = matched.id;
        } else if (slot.kind === "any-of" && slot.options) {
          for (const opt of slot.options) {
            if (opt.kind === "entity" && !opt.ref) {
              const matched = targetsByName.get(opt.label);
              if (matched) opt.ref = matched.id;
            }
          }
        }
      }
    } else if (entity.domain === "furniture") {
      for (const mat of entity.craftMaterials) {
        if (!mat.ref) {
          const matched = targetsByName.get(mat.name);
          if (matched) mat.ref = matched.id;
        }
      }
    }
  }
}

export function matchEntitiesForIngredientTag(
  tag: IngredientTag,
  entities: readonly CatalogEntity[],
): CatalogEntity[] {
  const matched: CatalogEntity[] = [];
  for (const entity of entities) {
    if (entity.domain !== "flora" && entity.domain !== "creatures") {
      continue;
    }
    const tagHit = tag.matchEntityTags.some((t) => entity.tags.includes(t));
    const subHit =
      entity.domain === "flora"
        ? tag.matchSubCategories.includes(entity.subCategory)
        : tag.matchSubCategories.includes(entity.subCategory) ||
          (entity.speciesType !== null && tag.matchSubCategories.includes(entity.speciesType));
    if (tagHit || subHit) {
      matched.push(entity);
    }
  }
  return matched;
}

export function buildCatalogRelations(
  entities: readonly CatalogEntity[],
  ingredientTags: readonly IngredientTag[],
): Record<string, EntityRelations> {
  const relations: Record<string, EntityRelations> = {};
  const byId = new Map<string, CatalogEntity>();
  const byName = new Map<string, CatalogEntity[]>();
  const tagsById = new Map<string, IngredientTag>();

  for (const entity of entities) {
    relations[entity.id] = emptyRelations();
    byId.set(entity.id, entity);
    const list = byName.get(entity.name) ?? [];
    list.push(entity);
    byName.set(entity.name, list);
  }

  for (const tag of ingredientTags) {
    tagsById.set(tag.id, tag);
  }

  const tagMembersCache = new Map<string, CatalogEntity[]>();
  for (const tag of ingredientTags) {
    tagMembersCache.set(tag.id, matchEntitiesForIngredientTag(tag, entities));
  }

  const linkRecipeIngredient = (recipe: RecipeEntity, ref: string | undefined, kind: string) => {
    if (!ref) return;
    if (kind === "entity") {
      const target = byId.get(ref);
      if (target) {
        pushUnique(relations[target.id]!.usedInRecipesDirect, toSummary(recipe));
      }
      return;
    }
    if (kind === "tag") {
      const tag = tagsById.get(ref);
      const members = tagMembersCache.get(ref) ?? [];
      for (const member of members) {
        pushUnique(
          relations[member.id]!.usedInRecipesByTag,
          toSummary(recipe, { viaTag: tag?.name ?? ref }),
        );
      }
    }
  };

  for (const entity of entities) {
    if (entity.domain === "recipes") {
      for (const slot of entity.ingredients) {
        if (slot.kind === "entity" || slot.kind === "tag") {
          linkRecipeIngredient(entity, slot.ref, slot.kind);
        } else if (slot.kind === "any-of" && slot.options) {
          for (const option of slot.options) {
            linkRecipeIngredient(entity, option.ref, option.kind);
          }
        }
      }
      if (entity.neighborSource) {
        const neighbors = (byName.get(entity.neighborSource) ?? []).filter(
          (candidate) => candidate.domain === "neighbors",
        );
        for (const neighbor of neighbors) {
          pushUnique(relations[neighbor.id]!.secretRecipesFromNeighbor, toSummary(entity));
        }
      }
    }

    if (entity.domain === "neighbors") {
      for (const favName of entity.favoriteItems) {
        const targets = byName.get(favName) ?? [];
        for (const target of targets) {
          pushUnique(relations[target.id]!.giftedToNeighbors, toSummary(entity));
        }
      }
    }

    if (entity.domain === "furniture") {
      for (const mat of entity.craftMaterials) {
        const target = mat.ref ? byId.get(mat.ref) : byName.get(mat.name)?.[0];
        if (target) {
          pushUnique(
            relations[target.id]!.usedInFurnitureCraft,
            toSummary(entity, { quantity: mat.quantity }),
          );
        }
      }
    }
  }

  // Same-set links for furniture & outfits
  const bySet = new Map<string, CatalogEntity[]>();
  for (const entity of entities) {
    if ((entity.domain === "furniture" || entity.domain === "outfits") && entity.setName) {
      const key = `${entity.domain}::${entity.setName}`;
      const list = bySet.get(key) ?? [];
      list.push(entity);
      bySet.set(key, list);
    }
  }
  for (const members of bySet.values()) {
    if (members.length < 2) continue;
    for (const member of members) {
      for (const peer of members) {
        if (peer.id !== member.id) {
          pushUnique(relations[member.id]!.sameSetItems, toSummary(peer));
        }
      }
    }
  }

  return relations;
}
