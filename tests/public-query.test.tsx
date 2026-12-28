import { expect, test } from "bun:test";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { PublicQueryProvider } from "../src/components/PublicQueryProvider";
import { usePricingCatalog } from "../src/features/pricing/queries";
import { useReleaseManifest } from "../src/features/download/queries";
import { useSiteNotice } from "../src/features/notice/queries";

function serverClient() {
  let captured: QueryClient | undefined;
  function Capture() {
    captured = useQueryClient();
    const release = useReleaseManifest();
    const pricing = usePricingCatalog();
    const notice = useSiteNotice();
    expect(notice.data).toBeUndefined();
    expect(notice.isPending).toBe(true);
    expect(notice.activeNotice).toBeNull();
    expect(release.data).toBeUndefined();
    expect(release.isPending).toBe(true);
    expect(pricing.data).toBeUndefined();
    expect(pricing.isPending).toBe(true);
    return null;
  }
  renderToStaticMarkup(
    <PublicQueryProvider>
      <Capture />
    </PublicQueryProvider>,
  );
  return captured!;
}

test("server renders isolate query caches and keep public queries disabled", () => {
  const first = serverClient();
  first.setQueryData(["private-test"], "request-one");
  const second = serverClient();
  expect(first).not.toBe(second);
  expect(second.getQueryData(["private-test"])).toBeUndefined();
  expect(first.isFetching()).toBe(0);
  expect(second.isFetching()).toBe(0);
  first.clear();
  second.clear();
});

test("static pages do not eagerly import query runtime; notice loads client-side", async () => {
  for (const file of [
    "src/router.tsx",
    "src/routes/__root.tsx",
    "src/routes/index.tsx",
    "src/routes/support.tsx",
    "src/lib/slots.ts",
  ]) {
    const source = await Bun.file(
      new URL(`../${file}`, import.meta.url),
    ).text();
    expect(source).not.toContain("@tanstack/react-query");
    expect(source).not.toContain("PublicQueryProvider");
    expect(source).not.toContain("slotQueries");
  }
  const root = await Bun.file(
    new URL("../src/routes/__root.tsx", import.meta.url),
  ).text();
  expect(root).toContain("SITE_SLOTS.endpoints.notice &&");
  expect(root).toContain("lazyRouteComponent");
});

test("global notices use a lightweight read without importing the query runtime", async () => {
  for (const path of [
    "src/features/notice/queries.ts",
    "src/components/SiteNoticeBanner.tsx",
  ]) {
    const source = await Bun.file(
      new URL(`../${path}`, import.meta.url),
    ).text();
    expect(source).not.toContain("@tanstack/react-query");
    expect(source).not.toContain("PublicQueryProvider");
  }
});
