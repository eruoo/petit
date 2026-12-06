import { readFile } from "node:fs/promises";
import { expect, test, type Locator } from "@playwright/test";
import { catalogDomains } from "../../shared/routes.ts";
import { aboutPageMetadata, siteMetadata } from "../../shared/site.ts";

const siteUrl = process.env.NUXT_PUBLIC_SITE_URL?.trim() ?? siteMetadata.origin;
const siteOrigin = siteUrl ? new URL(siteUrl).origin : undefined;
const imageUrl = siteOrigin ? `${siteOrigin}/og-image.png` : undefined;

async function expectOptionalAttribute(
  locator: Locator,
  attribute: string,
  value: string | undefined,
) {
  if (value === undefined) {
    await expect(locator).toHaveCount(0);
  } else {
    await expect(locator).toHaveAttribute(attribute, value);
  }
}

for (const { path, title, description } of [
  {
    path: "/",
    title: siteMetadata.title,
    description: siteMetadata.description,
  },
  ...catalogDomains.map((d) => ({
    path: d.path,
    title: d.seoTitle,
    description: d.seoDescription,
  })),
  {
    path: "/about",
    title: aboutPageMetadata.title,
    description: aboutPageMetadata.description,
  },
]) {
  test(`${path} 的静态 HTML 为无脚本抓取提供完整分享元数据与语义地标`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(path);
      await expect(page).toHaveTitle(title);
      await expect(page.locator("main#main-content")).toHaveCount(1);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator('head meta[name="description"]')).toHaveAttribute(
        "content",
        description,
      );
      await expectOptionalAttribute(
        page.locator('head link[rel="canonical"]'),
        "href",
        siteOrigin ? `${siteOrigin}${path}` : undefined,
      );
      await expectOptionalAttribute(
        page.locator('head meta[property="og:url"]'),
        "content",
        siteOrigin ? `${siteOrigin}${path}` : undefined,
      );
      await expectOptionalAttribute(
        page.locator('head meta[property="og:image"]'),
        "content",
        imageUrl,
      );
    } finally {
      await context.close();
    }
  });
}

test("料理静态详情页在禁用脚本时直接提供完整正文与规范 canonical", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    const detailPath = "/recipes/he-xu-hua-guo-cha";
    await page.goto(detailPath);
    await expect(page).toHaveTitle(/和煦花果茶/);
    await expect(page.getByRole("heading", { name: "和煦花果茶" })).toBeVisible();
    await expectOptionalAttribute(
      page.locator('head link[rel="canonical"]'),
      "href",
      siteOrigin ? `${siteOrigin}${detailPath}` : undefined,
    );
  } finally {
    await context.close();
  }
});

test("规范地址返回 200，尾斜杠与 HTML 别名统一重定向", async ({ request }) => {
  const path = "/about";
  const response = await request.get(path, { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  for (const suffix of ["/", "/index.html", ".html"]) {
    const redirect = await request.get(`${path}${suffix}?utm_source=seo-check`, {
      maxRedirects: 0,
    });
    expect(redirect.status()).toBe(307);
    expect(redirect.headers().location).toBe(`${path}?utm_source=seo-check`);
  }

  for (const [legacyPath, targetPath] of [
    ["/creatures/you-du", "/creatures/hu-ban-die"],
    ["/creatures/hong-gui", "/creatures/hong-gui-2"],
  ] as const) {
    const migrated = await request.get(legacyPath, { maxRedirects: 0 });
    expect(migrated.status()).toBe(301);
    expect(migrated.headers().location).toBe(targetPath);
  }
});

test("分享图、robots 与 sitemap 收录规范入口与静态详情页", async ({ request, page }) => {
  const og = await request.get("/og-image.png");
  expect(og.ok()).toBe(true);
  const bytes = await og.body();
  expect(bytes.equals(await readFile("public/og-image.png"))).toBe(true);

  const robots = await request.get("/robots.txt", { maxRedirects: 0 });
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toBe(
    `User-agent: *\nAllow: /\n${siteOrigin ? `Sitemap: ${siteOrigin}/sitemap.xml\n` : ""}`,
  );

  const sitemap = await request.get("/sitemap.xml", { maxRedirects: 0 });
  if (!siteOrigin) {
    expect(sitemap.status()).toBe(404);
    return;
  }
  expect(sitemap.status()).toBe(200);
  const urls = await page.evaluate(
    (xml) => {
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      return Array.from(doc.querySelectorAll("url > loc"), (node) => node.textContent ?? "");
    },
    await sitemap.text(),
  );
  expect(urls).toContain(`${siteOrigin}/`);
  expect(urls).toContain(`${siteOrigin}/recipes`);
  expect(urls).toContain(`${siteOrigin}/creatures`);
  expect(urls).toContain(`${siteOrigin}/flora`);
  expect(urls).toContain(`${siteOrigin}/neighbors`);
  expect(urls).toContain(`${siteOrigin}/explore`);
  expect(urls).toContain(`${siteOrigin}/furniture`);
  expect(urls).toContain(`${siteOrigin}/outfits`);
  expect(urls).toContain(`${siteOrigin}/checklist`);
  expect(urls).toContain(`${siteOrigin}/about`);
  expect(urls).toContain(`${siteOrigin}/recipes/he-xu-hua-guo-cha`);
  expect(urls).toContain(`${siteOrigin}/creatures/yin-yu`);
  expect(urls).toContain(`${siteOrigin}/flora/xiao-mai`);
  expect(urls).toContain(`${siteOrigin}/neighbors/yun-guo`);
});

test("未知路径返回 404", async ({ request }) => {
  for (const missingPath of ["/recipes/non-existent-dish-id", "/unknown-section"]) {
    const response = await request.get(missingPath);
    expect(response.status(), missingPath).toBe(404);
  }
});
