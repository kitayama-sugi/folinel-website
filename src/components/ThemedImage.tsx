import type { CSSProperties } from "react";

interface ThemedImageProps {
  light?: string | null;
  dark?: string | null;
  alt: string;
  width: number;
  height: number;
  className?: string;
}

function background(source: string, small: boolean) {
  // Only the bundled screenshots have generated responsive variants.
  if (
    source === "/images/preview-desktop-light.webp" ||
    source === "/images/preview-desktop-dark.webp"
  ) {
    const prefix = source.slice(0, -5);
    return small
      ? `image-set(url(${JSON.stringify(`${prefix}-768.webp`)}) 1x, url(${JSON.stringify(`${prefix}-1280.webp`)}) 2x)`
      : `image-set(url(${JSON.stringify(`${prefix}-1280.webp`)}) 1x, url(${JSON.stringify(source)}) 2x)`;
  }
  return `url(${JSON.stringify(source)})`;
}

/**
 * CSS selects the theme before paint, including stored user overrides. Unlike
 * two hidden <img> elements, it downloads only the selected image and needs no
 * hydration to discover its URL. An explicit ratio prevents layout shifts.
 */
export function ThemedImage({
  light,
  dark,
  alt,
  width,
  height,
  className = "",
}: ThemedImageProps) {
  const lightSource = light || dark;
  const darkSource = dark || light;
  if (!lightSource || !darkSource) return null;
  const style = {
    aspectRatio: `${width} / ${height}`,
    "--image-light": background(lightSource, false),
    "--image-dark": background(darkSource, false),
    "--image-light-small": background(lightSource, true),
    "--image-dark-small": background(darkSource, true),
  } as CSSProperties;
  return (
    <div
      className={`themed-image ${className}`.trim()}
      style={style}
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
    />
  );
}
