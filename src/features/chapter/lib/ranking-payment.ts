import type { RankingPaymentProof } from "../api/ranking";

/** The pay-and-prove form for the ranking fee, as it's being filled in. */
export interface RankingPaymentDraft {
  proofUrl: string | null;
  paidOn: string;
  reference: string;
}

export const emptyPaymentDraft = (): RankingPaymentDraft => ({
  proofUrl: null,
  paidOn: new Date().toISOString().slice(0, 10),
  reference: "",
});

/** The draft as the API takes it, or null while something is missing. */
export const toPaymentProof = (draft: RankingPaymentDraft): RankingPaymentProof | null =>
  draft.proofUrl && draft.paidOn
    ? { proofUrl: draft.proofUrl, paidOn: draft.paidOn, reference: draft.reference.trim() || null }
    : null;
