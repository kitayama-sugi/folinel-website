/** These approvals must reflect reviewed facts, not a deployment workaround. */
export const COMMERCIAL_PUBLICATION = {
  status: "unconfirmed" as "unconfirmed" | "approved",
  reviewedAt: null as string | null,
};

export const LEGAL_PUBLICATION: Record<
  "terms" | "privacy" | "refund" | "aup",
  { status: "draft" | "approved"; revisedAt: string | null; version: string }
> = {
  terms: { status: "draft", revisedAt: null, version: "1.0" },
  privacy: { status: "draft", revisedAt: null, version: "1.0" },
  refund: { status: "draft", revisedAt: null, version: "1.0" },
  aup: { status: "draft", revisedAt: null, version: "1.0" },
};
