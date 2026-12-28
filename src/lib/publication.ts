/** These approvals must reflect reviewed facts, not a deployment workaround. */
export const COMMERCIAL_PUBLICATION = {
  status: "unconfirmed" as "unconfirmed" | "approved",
  reviewedAt: null as string | null,
};

export const LEGAL_PUBLICATION: Record<
  "terms" | "privacy" | "refund",
  { status: "draft" | "approved"; revisedAt: string | null }
> = {
  terms: { status: "draft", revisedAt: null },
  privacy: { status: "draft", revisedAt: null },
  refund: { status: "draft", revisedAt: null },
};
