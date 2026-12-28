import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  COMMERCIAL_PUBLICATION,
  LEGAL_PUBLICATION,
} from "../src/lib/publication.ts";
import settings from "../project.inlang/settings.json";

type Approval = { status: string; revisedAt: string | null };
export function validReviewDate(
  date: string | null,
  now = Date.now(),
): boolean {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const time = Date.parse(date);
  return (
    Number.isFinite(time) &&
    time <= now &&
    new Date(time).toISOString().slice(0, 10) === date
  );
}
export function publicationIssues({
  legal,
  commercial,
  catalogs,
  pricingHtml,
}: {
  legal: Record<string, Approval>;
  commercial: { status: string; reviewedAt: string | null };
  catalogs: Record<string, Record<string, string>>;
  pricingHtml: Record<string, string>;
}): string[] {
  const issues: string[] = [];
  for (const page of ["terms", "privacy", "refund", "aup"]) {
    const approval = legal[page];
    if (approval?.status !== "approved")
      issues.push(`${page}: legal review has not been approved`);
    if (!approval || !validReviewDate(approval.revisedAt))
      issues.push(`${page}: verified revision date is missing or invalid`);
  }
  for (const [locale, catalog] of Object.entries(catalogs)) {
    for (const [key, value] of Object.entries(catalog)) {
      // Explanations of draft markers are not the legal document placeholders themselves.
      if (/^legal_draft_/.test(key)) continue;
      if (
        /\[(?:TBD|待填写)[^\]]*\]|(?:support|privacy)@example\.com/i.test(value)
      )
        issues.push(`${locale}.${key}: unresolved publication placeholder`);
    }
    const html = pricingHtml[locale];
    if (!html) {
      issues.push(`${locale}: missing built pricing HTML`);
      continue;
    }
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
    if (!main) {
      issues.push(`${locale}: built pricing page has no main content`);
      continue;
    }
    if (commercial.status === "unconfirmed") {
      if (!main.includes("pricing-pending"))
        issues.push(`${locale}: missing commercial hold notice`);
      if (
        /href=["'][^"']*\/checkout|[¥$€£]\s*\d|"@type"\s*:\s*"Offer"/i.test(
          html,
        )
      )
        issues.push(
          `${locale}: unconfirmed price, offer or checkout entry is published`,
        );
    } else if (commercial.status === "approved") {
      if (!validReviewDate(commercial.reviewedAt))
        issues.push("commercial: verified review date is missing or invalid");
      if (main.includes("pricing-pending"))
        issues.push(
          `${locale}: approved catalog has not been implemented and verified`,
        );
    } else issues.push("commercial: invalid publication state");
  }
  return issues;
}

if (import.meta.main) {
  const catalogs: Record<string, Record<string, string>> = {};
  const pricingHtml: Record<string, string> = {};
  const issues: string[] = [];
  for (const locale of settings.locales) {
    catalogs[locale] = JSON.parse(
      await readFile(resolve(`messages/${locale}.json`), "utf8"),
    );
    pricingHtml[locale] = await readFile(
      resolve(`dist/client/${locale}/pricing/index.html`),
      "utf8",
    ).catch(() => "");
    for (const page of ["terms", "privacy", "refund", "aup"] as const) {
      const html = await readFile(
        resolve(`dist/client/${locale}/${page}/index.html`),
        "utf8",
      ).catch(() => "");
      if (!html) issues.push(`${locale}/${page}: missing built legal HTML`);
      else if (
        /\[(?:TBD|待填写)[^\]]*\]|(?:support|privacy)@example\.com/i.test(html)
      )
        issues.push(
          `${locale}/${page}: built legal page still contains placeholders`,
        );
      if (
        LEGAL_PUBLICATION[page].status === "approved" &&
        /noindex|legal-notice/.test(html)
      )
        issues.push(`${locale}/${page}: built document still marked as draft`);
    }
  }
  issues.push(
    ...publicationIssues({
      legal: LEGAL_PUBLICATION,
      commercial: COMMERCIAL_PUBLICATION,
      catalogs,
      pricingHtml,
    }),
  );
  if (issues.length) {
    console.error(
      "Release blocked. Local preview builds remain available; do not bypass this check.\n" +
        issues.map((issue) => `- ${issue}`).join("\n"),
    );
    process.exitCode = 1;
  } else console.log("Release publication checks passed.");
}
