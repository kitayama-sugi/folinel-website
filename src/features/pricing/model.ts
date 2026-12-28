export type AiPackKey = "small" | "medium" | "large";

// 金额和点数字符串均为展示文案，不作为钱包或计费计算的数值。
export interface PricingPlanOverride {
  price?: string;
  originalPrice?: string | null;
  earlyBirdActive?: boolean;
}

export interface AiPackOverride {
  price?: string;
  points?: string;
  unitPrice?: string;
  featured?: boolean;
}

export interface PricingCatalogOverride {
  free?: { price?: string };
  pro?: PricingPlanOverride;
  packs?: Partial<Record<AiPackKey, AiPackOverride>>;
}
