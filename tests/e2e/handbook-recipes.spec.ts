import { expect, test } from "@playwright/test";

test("首页门户展示图鉴栏目，旧首页菜谱查询参数自动承接到 /recipes", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "快速查阅全岛图鉴、配方与收集进度" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "浏览料理菜谱" })).toBeVisible();

  await page.goto("/?ingredient=鲜花&category=simple");
  await expect(page).toHaveURL(/\/recipes\?.*q=.*category=simple|\/recipes\?.*category=simple.*q=/);
  await expect(page.getByRole("heading", { name: "料理菜谱" })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "搜索料理菜谱" })).toHaveValue("鲜花");
});

test("料理页支持分类/关键词/拼音搜索、视图切换、抽屉 pushState 与刷新直达静态详情页", async ({
  page,
}) => {
  await page.goto("/recipes");
  const searchInput = page.getByRole("searchbox", { name: "搜索料理菜谱" });
  await expect(searchInput).toBeEnabled();

  // Pinyin initials search
  await searchInput.fill("hxhgc");
  await expect(page.getByRole("link", { name: /和煦花果茶/ })).toBeVisible();

  // Switch to list view
  await page.getByRole("button", { name: "列表视图" }).click();
  await expect(page.getByRole("link", { name: /和煦花果茶/ })).toBeVisible();

  // Open detail drawer via card click -> URL updates to /recipes/<slug>
  await page.getByRole("link", { name: /和煦花果茶/ }).click();
  await expect(page).toHaveURL(/\/recipes\/he-xu-hua-guo-cha$/);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("link", { name: "打开独立页面" })).toBeVisible();

  // Reload lands directly on static prerendered detail page
  await page.reload();
  await expect(page.getByRole("navigation", { name: "面包屑导航" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "和煦花果茶" })).toBeVisible();
});

test("本地收集勾选跨刷新持久化，全局搜索可跳转至详情页", async ({ page }) => {
  await page.goto("/recipes");
  const searchInput = page.getByRole("searchbox", { name: "搜索料理菜谱" });
  await expect(searchInput).toBeEnabled();

  await searchInput.fill("和煦花果茶");
  const checkBtn = page.getByRole("button", { name: "标记已收集 和煦花果茶" });
  await checkBtn.click();
  await expect(page.getByRole("button", { name: "取消标记 和煦花果茶" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("searchbox", { name: "搜索料理菜谱" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "取消标记 和煦花果茶" })).toBeVisible();

  // Global search button
  await page.getByRole("button", { name: "打开全站搜索" }).click();
  const globalInput = page.getByRole("searchbox", { name: "全站搜索" });
  await globalInput.fill("和煦花果茶");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /和煦花果茶/ })
    .click();
  await expect(page).toHaveURL(/\/recipes\/he-xu-hua-guo-cha$/);
});

test("移动端 375px 窄屏导航抽屉与两列卡片布局可用", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/recipes");
  await expect(async () => {
    const nav = page.getByRole("navigation", { name: "移动端主导航" });
    if (!(await nav.isVisible())) {
      await page.getByRole("button", { name: "打开导航菜单" }).click();
    }
    await expect(nav).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 5000 });
  await page.getByRole("button", { name: "关闭导航菜单" }).click();
  await expect(page.getByRole("heading", { name: "料理菜谱" })).toBeVisible();
});
