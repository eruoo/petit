import { z } from "zod";

const nonEmptyText = z.string().trim().min(1);
const stableId = z.string().regex(/^[a-z]+:[a-z0-9][a-z0-9-]*$/);
const stableSlug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/);
const nonnegativeInt = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);

export const catalogDomainSchema = z.enum([
  "recipes",
  "creatures",
  "flora",
  "neighbors",
  "furniture",
  "outfits",
  "explore",
]);

export const qualitySchema = z.enum(["white", "green", "blue", "purple", "gold"]);
export type EntityQuality = z.infer<typeof qualitySchema>;

export const versionStatusSchema = z.enum(["ob-verified", "ob-unverified", "cbt-only"]);
export type VersionStatus = z.infer<typeof versionStatusSchema>;

export const entityFacetSchema = z.enum(["ingredient", "gift", "craft-material", "collectible"]);
export type EntityFacet = z.infer<typeof entityFacetSchema>;

export const sourceRefSchema = z.strictObject({
  site: nonEmptyText,
  page: nonEmptyText,
  url: z.string().url(),
  revision: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  retrievedAt: nonEmptyText,
  note: z.string().optional(),
});
export type SourceRef = z.infer<typeof sourceRefSchema>;

export const externalRefSchema = z.strictObject({
  id: z.union([z.string(), z.number()]).optional(),
  title: nonEmptyText,
  key: z.string().optional(),
});

export const baseEntitySchema = z.strictObject({
  id: stableId,
  slug: stableSlug,
  legacyIds: z.array(nonEmptyText).default([]),
  domain: catalogDomainSchema,
  facets: z.array(entityFacetSchema).default(["collectible"]),
  name: nonEmptyText,
  enName: z.string().nullable().default(null),
  aliases: z.array(nonEmptyText).default([]),
  quality: qualitySchema.nullable().default(null),
  icon: z.string().nullable().default(null),
  description: z.string().nullable().default(null),
  acquisition: z.string().nullable().default(null),
  tags: z.array(nonEmptyText).default([]),
  versionStatus: versionStatusSchema,
  verifiedFields: z.array(nonEmptyText).default([]),
  sources: z.array(sourceRefSchema).min(1),
  externalRefs: z.record(nonEmptyText, externalRefSchema).default({}),
});

export const recipeCategorySchema = z.enum([
  "simple",
  "signature",
  "guest",
  "neighbor",
  "miracle",
  "free",
  "other",
]);
export type RecipeCategory = z.infer<typeof recipeCategorySchema>;

export const cookwareSchema = z.enum(["煮锅", "烤箱", "榨汁机"]);
export type Cookware = z.infer<typeof cookwareSchema>;

export const ingredientOptionSchema = z.strictObject({
  kind: z.enum(["entity", "tag"]),
  label: nonEmptyText,
  ref: nonEmptyText.optional(),
});

export const ingredientSlotSchema = z.strictObject({
  slot: z.number().int().positive(),
  kind: z.enum(["entity", "tag", "any-of", "unknown"]),
  label: nonEmptyText,
  ref: nonEmptyText.optional(),
  options: z.array(ingredientOptionSchema).min(2).optional(),
  minQuality: z.enum(["blue", "purple", "gold"]).nullable().default(null),
  quantity: z.number().int().positive().default(1),
});
export type IngredientSlot = z.infer<typeof ingredientSlotSchema>;

export const recipeBuffSchema = z.strictObject({
  name: nonEmptyText,
  tier: z
    .union([z.literal(1), z.literal(2), z.literal(3)])
    .nullable()
    .default(null),
  durationSeconds: nonnegativeInt.nullable().default(null),
  uses: nonnegativeInt.nullable().default(null),
  raw: nonEmptyText,
});
export type RecipeBuff = z.infer<typeof recipeBuffSchema>;

export const recipeEntitySchema = baseEntitySchema.extend({
  domain: z.literal("recipes"),
  category: recipeCategorySchema,
  difficulty: z.string().nullable().default(null),
  cookware: cookwareSchema.nullable().default(null),
  energy: nonnegativeInt.nullable().default(null),
  buff: recipeBuffSchema.nullable().default(null),
  regionTag: z.string().nullable().default(null),
  dishTypes: z.array(nonEmptyText).default([]),
  neighborSource: z.string().nullable().default(null),
  ingredients: z.array(ingredientSlotSchema).default([]),
});
export type RecipeEntity = z.infer<typeof recipeEntitySchema>;

export const spawnConditionSchema = z.strictObject({
  region: z.string().nullable().default(null),
  habitat: z.string().nullable().default(null),
  seasons: z.array(nonEmptyText).default([]),
  timeOfDay: z.enum(["all", "day", "night"]).nullable().default(null),
  weather: z.enum(["any", "rain", "snow"]).nullable().default(null),
});

export const creatureEntitySchema = baseEntitySchema.extend({
  domain: z.literal("creatures"),
  subCategory: z.enum(["aquatic", "terrestrial", "coastal"]),
  catalogNumber: z.string().nullable().default(null),
  series: z.string().nullable().default(null),
  speciesType: z.string().nullable().default(null),
  scientificName: z.string().nullable().default(null),
  sizeMin: z.number().nonnegative().nullable().default(null),
  sizeMax: z.number().nonnegative().nullable().default(null),
  spawns: z.array(spawnConditionSchema).default([]),
  habit: z.string().nullable().default(null),
});
export type CreatureEntity = z.infer<typeof creatureEntitySchema>;

export const floraVariantSchema = z.strictObject({
  key: stableSlug,
  name: nonEmptyText,
  quality: qualitySchema.nullable().default(null),
  icon: z.string().nullable().default(null),
  description: z.string().nullable().default(null),
  tags: z.array(nonEmptyText).default([]),
});

export const floraEntitySchema = baseEntitySchema.extend({
  domain: z.literal("flora"),
  subCategory: z.enum(["crop", "flower", "forage", "environment", "material"]),
  regionTag: z.string().nullable().default(null),
  color: z.string().nullable().default(null),
  variants: z.array(floraVariantSchema).default([]),
});
export type FloraEntity = z.infer<typeof floraEntitySchema>;

export const neighborEntitySchema = baseEntitySchema.extend({
  domain: z.literal("neighbors"),
  nickname: z.string().nullable().default(null),
  role: z.string().nullable().default(null),
  birthday: z.string().nullable().default(null),
  home: z.string().nullable().default(null),
  galaxy: z.string().nullable().default(null),
  planet: z.string().nullable().default(null),
  debutSeason: z.string().nullable().default(null),
  hobbies: z.array(nonEmptyText).default([]),
  talents: z.array(nonEmptyText).default([]),
  favoriteItems: z.array(nonEmptyText).default([]),
  likedTags: z.array(nonEmptyText).default([]),
  dislikedTags: z.array(nonEmptyText).default([]),
  giftHint: z.string().nullable().default(null),
});
export type NeighborEntity = z.infer<typeof neighborEntitySchema>;

export const craftMaterialSchema = z.strictObject({
  name: nonEmptyText,
  quantity: z.number().int().positive(),
  ref: nonEmptyText.optional(),
});

export const furnitureEntitySchema = baseEntitySchema.extend({
  domain: z.literal("furniture"),
  furnitureCategory: z.string().nullable().default(null),
  materials: z.array(nonEmptyText).default([]),
  colors: z.array(nonEmptyText).default([]),
  setName: z.string().nullable().default(null),
  craftMaterials: z.array(craftMaterialSchema).default([]),
});
export type FurnitureEntity = z.infer<typeof furnitureEntitySchema>;

export const outfitEntitySchema = baseEntitySchema.extend({
  domain: z.literal("outfits"),
  outfitCategory: z.string().nullable().default(null),
  styles: z.array(nonEmptyText).default([]),
  colors: z.array(nonEmptyText).default([]),
  materials: z.array(nonEmptyText).default([]),
  setName: z.string().nullable().default(null),
});
export type OutfitEntity = z.infer<typeof outfitEntitySchema>;

export const exploreEntitySchema = baseEntitySchema.extend({
  domain: z.literal("explore"),
  exploreCategory: z.enum(["luca-fruit", "galaxy", "island", "event", "redeem-code", "guide"]),
  subType: z.string().nullable().default(null),
  startDate: z.string().nullable().default(null),
  endDate: z.string().nullable().default(null),
  code: z.string().nullable().default(null),
  rewards: z.string().nullable().default(null),
  unlockCondition: z.string().nullable().default(null),
});
export type ExploreEntity = z.infer<typeof exploreEntitySchema>;

export const catalogEntitySchema = z.discriminatedUnion("domain", [
  recipeEntitySchema,
  creatureEntitySchema,
  floraEntitySchema,
  neighborEntitySchema,
  furnitureEntitySchema,
  outfitEntitySchema,
  exploreEntitySchema,
]);
export type CatalogEntity = z.infer<typeof catalogEntitySchema>;

export const canonicalDomainFileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  domain: catalogDomainSchema,
  generatedAt: nonEmptyText,
  sourceSummary: z.array(sourceRefSchema).min(1),
  items: z.array(catalogEntitySchema),
});
export type CanonicalDomainFile = z.infer<typeof canonicalDomainFileSchema>;

export const idRegistryEntrySchema = z.strictObject({
  id: stableId,
  slug: stableSlug,
  sourceKey: nonEmptyText,
  legacyIds: z.array(nonEmptyText).default([]),
  aliases: z.array(nonEmptyText).default([]),
});

export const idRegistryFileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  domain: catalogDomainSchema,
  entries: z.array(idRegistryEntrySchema),
});
export type IdRegistryFile = z.infer<typeof idRegistryFileSchema>;

export const patchEntrySchema = z.strictObject({
  id: nonEmptyText,
  entityId: stableId,
  op: z.enum(["override", "add", "exclude"]),
  path: nonEmptyText.optional(),
  expectedBase: z.unknown().optional(),
  value: z.unknown().optional(),
  markVerified: z.boolean().optional(),
  reason: nonEmptyText,
  source: z.string().optional(),
});
export type PatchEntry = z.infer<typeof patchEntrySchema>;

export const patchFileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  domain: catalogDomainSchema,
  patches: z.array(patchEntrySchema),
});
export type PatchFile = z.infer<typeof patchFileSchema>;

export const ingredientTagSchema = z.strictObject({
  id: z.string().regex(/^tag:[a-z0-9-]+$/),
  name: nonEmptyText,
  aliases: z.array(nonEmptyText).default([]),
  description: nonEmptyText,
  matchEntityTags: z.array(nonEmptyText).default([]),
  matchSubCategories: z.array(nonEmptyText).default([]),
  exampleItems: z.array(nonEmptyText).default([]),
});
export type IngredientTag = z.infer<typeof ingredientTagSchema>;

export const ingredientTaxonomyFileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  tags: z.array(ingredientTagSchema),
});
export type IngredientTaxonomyFile = z.infer<typeof ingredientTaxonomyFileSchema>;

export const mediaAssetSchema = z.strictObject({
  id: nonEmptyText,
  filename: nonEmptyText,
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  bytes: z.number().int().positive(),
  sourceSite: nonEmptyText,
  sourceUrl: z.string().optional(),
});
export type MediaAsset = z.infer<typeof mediaAssetSchema>;

export const mediaManifestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  assets: z.record(nonEmptyText, mediaAssetSchema),
});
export type MediaManifest = z.infer<typeof mediaManifestSchema>;

export const searchIndexEntrySchema = z.strictObject({
  id: stableId,
  slug: stableSlug,
  domain: catalogDomainSchema,
  path: nonEmptyText,
  name: nonEmptyText,
  enName: z.string().nullable(),
  aliases: z.array(z.string()),
  pinyin: z.string(),
  initials: z.string(),
  keywords: z.array(z.string()),
  quality: qualitySchema.nullable(),
  icon: z.string().nullable(),
  versionStatus: versionStatusSchema,
  subtitle: z.string(),
});
export type SearchIndexEntry = z.infer<typeof searchIndexEntrySchema>;

export const entityLinkSummarySchema = z.strictObject({
  id: stableId,
  slug: stableSlug,
  domain: catalogDomainSchema,
  name: nonEmptyText,
  path: nonEmptyText,
  viaTag: z.string().optional(),
  quantity: z.number().int().positive().optional(),
});
export type EntityLinkSummary = z.infer<typeof entityLinkSummarySchema>;

export const entityRelationsSchema = z.strictObject({
  usedInRecipesDirect: z.array(entityLinkSummarySchema).default([]),
  usedInRecipesByTag: z.array(entityLinkSummarySchema).default([]),
  giftedToNeighbors: z.array(entityLinkSummarySchema).default([]),
  secretRecipesFromNeighbor: z.array(entityLinkSummarySchema).default([]),
  usedInFurnitureCraft: z.array(entityLinkSummarySchema).default([]),
  sameSetItems: z.array(entityLinkSummarySchema).default([]),
});
export type EntityRelations = z.infer<typeof entityRelationsSchema>;

export const checklistStorageSchema = z.strictObject({
  schemaVersion: z.literal(1),
  updatedAt: nonEmptyText,
  checked: z.record(nonEmptyText, z.literal(true)),
});
export type ChecklistStorage = z.infer<typeof checklistStorageSchema>;
