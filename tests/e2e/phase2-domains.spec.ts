import { expect, test } from "@playwright/test";

test("生物图鉴支持大类与环境快筛、抽屉 pushState 与静态详情页直达", async ({ page }) => {
  await page.goto("/creatures");
  await expect(page.getByRole("heading", { name: "生物图鉴" })).toBeVisible();
  const search = page.getByRole("searchbox", { name: "搜索生物图鉴" });
  await expect(search).toBeEnabled();

  await page.getByRole("combobox", { name: "按地区星系筛选" }).selectOption("沐雪");
  await search.fill("银鱼");
  await expect(page.getByRole("link", { name: /银鱼/ })).toBeVisible();

  await page.getByRole("link", { name: /银鱼/ }).click();
  await expect(page).toHaveURL(/\/creatures\/yin-yu$/);
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("navigation", { name: "面包屑导航" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "银鱼" })).toBeVisible();
});

test("种植采集页展示作物 5 形态变体并支持双向跳转至料理配方", async ({ page }) => {
  await page.goto("/flora");
  const search = page.getByRole("searchbox", { name: "搜索种植与采集" });
  await expect(search).toBeEnabled();
  await search.fill("小麦");
  await page
    .getByRole("link", { name: /小麦/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/flora\/xiao-mai$/);
  await expect(page.getByText("收获形态变体（5 种）")).toBeVisible();
  await expect(page.getByText("梦幻果王小麦")).toBeVisible();
  await expect(page.getByText(/配方直接点名使用/)).toBeVisible();
});

test("友邻居民页支持双向跳转至偏爱料理与专属秘制料理", async ({ page }) => {
  await page.goto("/neighbors/yun-guo");
  await expect(page.getByRole("heading", { name: /云果/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "竹香苹果冰" }).first()).toBeVisible();
  await page.getByRole("link", { name: "竹香苹果冰" }).first().click();
  await expect(page).toHaveURL(/\/recipes\/zhu-xiang-ping-guo-bing$/);
  await expect(page.getByRole("heading", { name: "竹香苹果冰" })).toBeVisible();
});

test("探索页展示公测兑换码、星系跳转生物筛选与收集进度中心联动", async ({ page }) => {
  await page.goto("/explore");
  await expect(page.getByRole("heading", { name: "星屿与探索" })).toBeVisible();
  const cnCard = page.locator("#explore-code-mwdx1204");
  await expect(cnCard.getByText("MWDX1204", { exact: true })).toBeVisible();
  await expect(cnCard.getByText("国服", { exact: true })).toBeVisible();
  const globalCard = page.locator("#explore-code-ptpl1204");
  await expect(globalCard.getByText("PTPL1204", { exact: true })).toBeVisible();
  await expect(globalCard.getByText("国际服", { exact: true })).toBeVisible();
  await expect(page.getByText("星纹草地")).toBeVisible();

  await expect(async () => {
    const btn = page.getByRole("button", { name: "标记已解锁 星纹草地" });
    if (await btn.isVisible()) await btn.click();
    await expect(page.getByRole("button", { name: "取消标记 星纹草地" })).toBeVisible({
      timeout: 500,
    });
  }).toPass({ timeout: 5000 });

  await page.goto("/checklist");
  await expect(page.getByRole("heading", { name: "本地收集进度中心" })).toBeVisible();
  await expect(page.getByText(/1 \/ 23/)).toBeVisible();
});
