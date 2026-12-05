import { defineConfig } from "oxlint";

export default defineConfig({
  plugins: ["typescript", "unicorn", "oxc", "vue"],
  ignorePatterns: [
    "public/data/**",
    "app/generated/**",
    "shared/catalog/generated-routes.ts",
    ".cache/**",
  ],
  categories: {
    correctness: "error",
  },
});
