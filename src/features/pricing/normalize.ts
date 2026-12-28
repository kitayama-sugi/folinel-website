import { readOptionalString, unwrapPayload } from "../../lib/payload";
import type {
  AiPackKey,
  AiPackOverride,
  PricingCatalogOverride,
  PricingPlanOverride,
} from "./model";

const AI_PACK_KEYS: readonly AiPackKey[] = ["small", "medium", "large"];

export function normalizePricingCatalog(raw: unknown): PricingCatalogOverride {
  const payload = unwrapPayload(raw);
  const result: PricingCatalogOverride = {};
  if (payload.free && typeof payload.free === "object") {
    const freeRecord = payload.free as Record<string, unknown>;
    const price = readOptionalString(freeRecord.price);
    if (price) result.free = { price };
  }
  if (payload.pro && typeof payload.pro === "object") {
    const proRecord = payload.pro as Record<string, unknown>;
    const pro: PricingPlanOverride = {};
    const price = readOptionalString(proRecord.price);
    if (price) pro.price = price;
    if (proRecord.originalPrice === null) {
      pro.originalPrice = null;
    } else {
      const originalPrice = readOptionalString(proRecord.originalPrice);
      if (originalPrice) pro.originalPrice = originalPrice;
    }
    if (typeof proRecord.earlyBirdActive === "boolean")
      pro.earlyBirdActive = proRecord.earlyBirdActive;
    if (Object.keys(pro).length > 0) result.pro = pro;
  }
  if (payload.packs && typeof payload.packs === "object") {
    const rawPacks = payload.packs as Record<string, unknown>;
    const packs: Partial<Record<AiPackKey, AiPackOverride>> = {};
    for (const key of AI_PACK_KEYS) {
      const entry = rawPacks[key];
      if (!entry || typeof entry !== "object") continue;
      const record = entry as Record<string, unknown>;
      const pack: AiPackOverride = {};
      const price = readOptionalString(record.price);
      const points = readOptionalString(record.points);
      const unitPrice = readOptionalString(record.unitPrice);
      if (price) pack.price = price;
      if (points) pack.points = points;
      if (unitPrice) pack.unitPrice = unitPrice;
      if (typeof record.featured === "boolean") pack.featured = record.featured;
      if (Object.keys(pack).length > 0) packs[key] = pack;
    }
    if (Object.keys(packs).length > 0) result.packs = packs;
  }
  return result;
}
