import { afterEach, expect, test } from "bun:test";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  checkOgImages,
  prepareSiteAssets,
} from "../scripts/generate-site-assets";
import {
  SITE_LOCALES,
  ogImagePath,
  renderRobots,
  renderSitemap,
} from "../src/lib/siteConfig";

const root = new URL("../", import.meta.url);
const temporary = new Set<string>();
afterEach(async () => {
  for (const directory of temporary) {
    await rm(directory, { recursive: true, force: true });
    temporary.delete(directory);
  }
});
async function fixture() {
  const directory = await mkdtemp(
    join(process.env.PI_SCRATCH_DIR ?? tmpdir(), "lateron-site-assets-"),
  );
  temporary.add(directory);
  const project = pathToFileURL(`${directory}/`);
  const assets = new URL("public/", project);
  await mkdir(new URL("images/", assets), { recursive: true });
  for (const locale of SITE_LOCALES) {
    const path = ogImagePath(locale).slice(1);
    await copyFile(new URL(`public/${path}`, root), new URL(path, assets));
  }
  return { project, assets };
}

test("普通预构建保留 Git 封面，仅生成 sitemap 和 robots", async () => {
  const { project, assets } = await fixture();
  const paths = SITE_LOCALES.map(
    (locale) => new URL(ogImagePath(locale).slice(1), assets),
  );
  const before = await Promise.all(paths.map((path) => readFile(path)));
  await prepareSiteAssets(project);
  expect(await Promise.all(paths.map((path) => readFile(path)))).toEqual(
    before,
  );
  expect(await readFile(new URL("sitemap.xml", assets), "utf8")).toBe(
    renderSitemap(),
  );
  expect(await readFile(new URL("robots.txt", assets), "utf8")).toBe(
    renderRobots(),
  );
});

test("缺少封面时提示手动生成，不自动启动浏览器", async () => {
  const { project, assets } = await fixture();
  await rm(new URL(ogImagePath("zh").slice(1), assets));
  await expect(prepareSiteAssets(project)).rejects.toThrow(
    "bun run og:generate",
  );
  expect(await Bun.file(new URL("sitemap.xml", assets)).exists()).toBe(false);
});

test.each(["truncated", "signature", "header", "width", "height"])(
  "拒绝不符合 PNG 封面要求的文件：%s",
  async (invalid) => {
    const { assets } = await fixture();
    const image = new URL(ogImagePath("zh").slice(1), assets);
    let png = await readFile(image);
    if (invalid === "truncated") png = png.subarray(0, 20);
    if (invalid === "signature") png[0] = 0;
    if (invalid === "header") png.write("FAIL", 12, "ascii");
    if (invalid === "width") png.writeUInt32BE(1, 16);
    if (invalid === "height") png.writeUInt32BE(1, 20);
    await writeFile(image, png);
    await expect(checkOgImages(assets)).rejects.toThrow("bun run og:generate");
  },
);

test("中英文封面不能用同一张图片代替", async () => {
  const { assets } = await fixture();
  await copyFile(
    new URL(ogImagePath("zh").slice(1), assets),
    new URL(ogImagePath("en").slice(1), assets),
  );
  await expect(checkOgImages(assets)).rejects.toThrow("bun run og:generate");
});

test("OG 重绘与浏览器 SEO 检查独立于部署构建，质量验证仍保留 SEO", async () => {
  const { scripts } = await Bun.file(new URL("package.json", root)).json();
  expect(scripts["og:generate"]).toBe(
    "bun scripts/generate-site-assets.ts --og",
  );
  expect(scripts.build).toContain("--prebuild");
  expect(scripts.build).toContain("--postbuild");
  expect(scripts.build).not.toMatch(/--og|og:generate|check-seo|check:seo/);
  expect(scripts.verify).toContain("bun run check:seo");
  expect(scripts["build:release"]).toBe(
    "bun run build && bun run check:release",
  );
});
