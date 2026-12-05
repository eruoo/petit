import { expect, test } from "@playwright/test";

test("关于页展示公测版本标识说明、数据来源与本地收集备份导入导出", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { name: "关于 Petit" })).toBeVisible();
  await expect(page.getByText("公测已核实")).toBeVisible();
  await expect(page.getByRole("link", { name: /xbgdwiki\.com/ })).toBeVisible();
  await expect(page.getByText("archive/cbt3-recipes")).toBeVisible();

  const backupBox = page.getByRole("textbox", { name: "收集记录 JSON 备份" });
  await backupBox.fill(
    JSON.stringify({
      schemaVersion: 1,
      updatedAt: "2026-12-05T00:00:00.000Z",
      checked: { "recipe:he-xu-hua-guo-cha": true },
    }),
  );
  await page.getByRole("button", { name: "合并导入" }).click();
  await expect(page.getByText("导入成功，当前已收集 1 条记录")).toBeVisible();
});
