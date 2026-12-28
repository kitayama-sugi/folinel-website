// Regenerate responsive assets from the original screenshots and logos.
// Requires: bunx playwright install chromium
import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const images = new URL("../public/images/", import.meta.url);
const jobs = [
  ...["light", "dark"].flatMap((theme) =>
    [768, 1280].map((width) => ({
      source: `preview-desktop-${theme}.webp`,
      output: `preview-desktop-${theme}-${width}.webp`,
      width,
      quality: 0.9,
    })),
  ),
  ...["lateron-logo", "lateron-logo-white"].map((name) => ({
    source: `${name}.png`,
    output: `${name}.webp`,
    width: 260,
    quality: 0.95,
  })),
];
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route("https://images.local/*", async (route) => {
    const name = new URL(route.request().url()).pathname.slice(1);
    if (!jobs.some((job) => job.source === name)) return route.abort();
    return route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      body: await readFile(new URL(name, images)),
      contentType: name.endsWith(".png") ? "image/png" : "image/webp",
    });
  });
  for (const job of jobs) {
    const result = await page.evaluate(async ({ source, width, quality }) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.src = `https://images.local/${source}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = Math.round(
        (image.naturalHeight * width) / image.naturalWidth,
      );
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable");
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/webp", quality).split(",")[1];
    }, job);
    const data = Buffer.from(result, "base64");
    const output = new URL(job.output, images);
    await writeFile(output, data);
    console.log(`${fileURLToPath(output)}: ${data.length} bytes`);
  }
} finally {
  await browser.close();
}
