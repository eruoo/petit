import { expect, test } from "@playwright/test";

test("家具与蓝图支持分片加载、蓝图筛选、分块展开与 ?item= 抽屉深链及材料跳转", async ({ page }) => {
  await page.goto("/furniture");
  await expect(page.getByRole("heading", { name: "家具与蓝图" })).toBeVisible();

  // Wait for full 890-item shard to load and verify 48-item chunked rendering
  await expect(page.getByText(/显示 48 \/ 890 件家具/)).toBeVisible();
  const loadMoreBtn = page.getByRole("button", { name: /加载更多/ });
  await expect(loadMoreBtn).toBeVisible();
  await loadMoreBtn.click();
  await expect(page.getByText(/显示 96 \/ 890 件家具/)).toBeVisible();

  // Filter craftable blueprints and search by material/name
  await page.getByLabel("仅看可合成").check();
  await page.getByLabel("搜索家具与蓝图").fill("毛绒偶憩玩偶台");
  await expect(page.getByText(/显示 1 \/ 1 件家具/)).toBeVisible();

  // Click card to open drawer and update URL to ?item=
  await page.getByRole("link", { name: /毛绒偶憩玩偶台/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/\/furniture\?.*item=mao-rong-ou-qi-wan-ou-tai/);

  // Craft material links to /flora/[slug]
  const gumLink = dialog.getByRole("link", { name: /树胶/ });
  await expect(gumLink).toBeVisible();
  await expect(dialog.getByText("同套组 / 同套装", { exact: false })).toBeVisible();

  // Direct deep link restores drawer on reload
  await page.reload();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: "毛绒偶憩玩偶台" }).first(),
  ).toBeVisible();

  // Clicking craft material navigates to flora detail page with reverse furniture relation
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /树胶/ })
    .click();
  await expect(page).toHaveURL(/\/flora\/shu-jiao/);
  await expect(page.getByText(/用于家具合成/)).toBeVisible();
});

test("服饰装扮支持部位/风格筛选、抽屉深链与同套装切换", async ({ page }) => {
  await page.goto("/outfits");
  await expect(page.getByRole("heading", { name: "服饰装扮" })).toBeVisible();
  await expect(page.getByText(/显示 48 \/ 590 件服饰/)).toBeVisible();

  await page.getByLabel("按风格筛选").selectOption("古典");
  await page.getByLabel("搜索服饰装扮").fill("露草农服");
  await expect(page.getByText(/显示 1 \/ 1 件服饰/)).toBeVisible();

  await page.getByRole("link", { name: /露草农服/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/\/outfits\?.*item=lu-cao-nong-fu/);

  // Same-set peer link switches drawer in-place
  await expect(dialog.getByRole("link", { name: "露草农裤" })).toBeVisible();
  await dialog.getByRole("link", { name: "露草农裤" }).click();
  await expect(page).toHaveURL(/\/outfits\?.*item=lu-cao-nong-ku/);
  await expect(dialog.getByRole("heading", { name: "露草农裤" }).first()).toBeVisible();
});

test("全局搜索可检索家具与服饰并直达抽屉，首页快捷键仅开单个弹窗，探索深链可定位条目", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  const searchInput = page.getByRole("searchbox", { name: "全站搜索" });
  await searchInput.fill("假日渔船");
  await expect(page.getByRole("button", { name: /假日渔船/ })).toBeVisible();
  await page.getByRole("button", { name: /假日渔船/ }).click();
  await expect(page).toHaveURL(/\/furniture\?item=jia-ri-yu-chuan/);
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: "假日渔船" }).first(),
  ).toBeVisible();

  // Deep link to hidden CBT event in /explore auto-reveals and highlights it
  await page.goto("/explore?item=event-san-ce");
  await expect(page.locator("#explore-event-san-ce")).toBeVisible();
  await expect(page.locator("#explore-event-san-ce")).toHaveClass(/is-highlighted/);

  await page.goto("/checklist");
  await expect(page.getByRole("heading", { name: "家具与蓝图" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "服饰装扮" })).toBeVisible();
});
