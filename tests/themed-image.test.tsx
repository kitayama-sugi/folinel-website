import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ThemedImage } from "../src/components/ThemedImage";

const render = (light?: string | null, dark?: string | null, alt = "Preview") =>
  renderToStaticMarkup(
    <ThemedImage
      light={light}
      dark={dark}
      alt={alt}
      width={1600}
      height={900}
    />,
  );

test("themed images reserve space and expose a single accessible image", () => {
  const html = render(
    "/images/preview-desktop-light.webp",
    "/images/preview-desktop-dark.webp",
  );
  expect(html).toContain("aspect-ratio:1600 / 900");
  expect(html).toContain('role="img"');
  expect(html).toContain('aria-label="Preview"');
  expect(html).not.toContain("<img");
  expect(html).toContain("preview-desktop-light-768.webp");
  expect(html).toContain("preview-desktop-dark-1280.webp");
  expect(html).toContain("image-set(");
});

test("custom and single-theme URLs use the supplied source without inventing variants", () => {
  for (const [light, dark] of [
    ["/custom.webp", null],
    [null, "https://cdn.example/shot.png"],
    ["", "/fallback.png"],
  ]) {
    const html = render(light, dark, "");
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('role="img"');
    expect(html).not.toContain("image-set(");
    expect(html).toContain(`url(&quot;${light || dark}&quot;)`);
    expect(html.match(/url\(/g)).toHaveLength(4);
  }
  expect(render(null, null)).toBe("");
});
