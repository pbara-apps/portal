/** One year's ranking examination moves through these stages, in order. */
export type RankingStage =
  | "draft"
  | "registration_open"
  | "registration_closed"
  | "results_entry"
  | "published"
  | "archived";

export const RANKING_STAGE_LABELS: Record<RankingStage, string> = {
  draft: "Draft",
  registration_open: "Registration open",
  registration_closed: "Registration closed",
  results_entry: "Results entry",
  published: "Results published",
  archived: "Archived",
};

export interface RankingSession {
  id: string;
  year: number;
  title: string;
  /** Naira per candidate; 0 means free. */
  fee: number;
  registrationDeadline: string;
  examDate: string | null;
  venue: string | null;
  instructions: string | null;
  stage: RankingStage;
  openedAt: string | null;
  closedAt: string | null;
  counts: { candidates: number; chapters: number };
}

type Named = { id: string; name: string };

export interface RankingRegistration {
  id: string;
  candidateNumber: string;
  member: { id: string; fullName: string; memberId: string | null; ranNumber: string | null; photo: string | null };
  church: Named;
  chapter: Named;
  fromRank: Named;
  examRank: Named & { category: string };
  /** The batch payment covering him; null when the session is free. */
  payment: { id: string; status: RankingPaymentStatus } | null;
  registeredBy: string | null;
  createdAt: string;
}

export type RankingPaymentStatus = "pending" | "verified" | "rejected";

export const RANKING_PAYMENT_LABELS: Record<RankingPaymentStatus, string> = {
  pending: "Awaiting check",
  verified: "Paid",
  rejected: "Payment rejected",
};

export const RANKING_PAYMENT_CLASSES: Record<RankingPaymentStatus, string> = {
  pending: "bg-sky-100 text-sky-800",
  verified: "bg-emerald-100 text-emerald-700",
  rejected: "bg-rose-100 text-rose-700",
};

/** The fee for one batch of candidates, paid and proven when registering; finance verifies it. */
export interface RankingPayment {
  id: string;
  chapter: Named;
  church: Named;
  candidates: number;
  amount: number;
  paidOn: string;
  reference: string | null;
  proofUrl: string;
  status: RankingPaymentStatus;
  reviewNote: string | null;
  /** Given by finance on verification, e.g. RCPT-000042. */
  receiptNumber: string | null;
  submittedBy: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

/** What candidates owe (candidates × fee) and how much of it was confirmed, is awaiting a check or was rejected. */
export interface RankingFeeTotals {
  expected: number;
  confirmed: number;
  pending: number;
  rejected: number;
}

export interface RankingChapterRow {
  chapter: Named;
  church: Named;
  candidates: number;
  fees: RankingFeeTotals;
}

export interface RankingSummary {
  candidates: number;
  chapters: number;
  byRank: { rank: string; order: number; count: number }[];
  fees: RankingFeeTotals;
}

export interface RankingSessionDetail {
  session: RankingSession;
  registrations: RankingRegistration[];
  payments: RankingPayment[];
  chapters: RankingChapterRow[];
  summary: RankingSummary;
}

export type SessionInput = {
  year: number;
  title?: string | null;
  fee: number;
  registrationDeadline: string;
  examDate?: string | null;
  venue?: string | null;
  instructions?: string | null;
};

/* eslint-disable @typescript-eslint/no-explicit-any -- API payloads are mapped field by field below. */
const idOf = (raw: any) => String(raw?._id ?? raw?.id ?? raw ?? "");
const named = (raw: any): Named => ({ id: idOf(raw), name: raw?.name ?? "" });

export function mapRankingSession(raw: any): RankingSession {
  return {
    id: idOf(raw),
    year: raw.year,
    title: raw.title,
    fee: raw.fee ?? 0,
    registrationDeadline: raw.registrationDeadline,
    examDate: raw.examDate ?? null,
    venue: raw.venue ?? null,
    instructions: raw.instructions ?? null,
    stage: raw.stage,
    openedAt: raw.openedAt ?? null,
    closedAt: raw.closedAt ?? null,
    counts: raw.counts ?? { candidates: 0, chapters: 0 },
  };
}

export function mapRankingRegistration(raw: any): RankingRegistration {
  return {
    id: idOf(raw),
    candidateNumber: raw.candidateNumber,
    member: {
      id: idOf(raw.member),
      fullName: raw.member?.fullName ?? "Removed member",
      memberId: raw.member?.memberId ?? null,
      ranNumber: raw.member?.ranNumber ?? null,
      photo: raw.member?.photo ?? null,
    },
    church: named(raw.church),
    chapter: named(raw.chapter),
    fromRank: named(raw.fromRank),
    examRank: { ...named(raw.examRank), category: raw.examRank?.category ?? "" },
    payment: raw.payment ? { id: idOf(raw.payment), status: raw.payment.status } : null,
    registeredBy: raw.registeredBy?.name ?? null,
    createdAt: raw.createdAt,
  };
}

export function mapRankingPayment(raw: any): RankingPayment {
  return {
    id: idOf(raw),
    chapter: named(raw.chapter),
    church: named(raw.church),
    candidates: raw.candidates ?? 0,
    amount: raw.amount ?? 0,
    paidOn: raw.paidOn,
    reference: raw.reference ?? null,
    proofUrl: raw.proofUrl,
    status: raw.status,
    reviewNote: raw.reviewNote ?? null,
    receiptNumber: raw.receiptNumber ?? null,
    submittedBy: raw.submittedBy?.name ?? null,
    reviewedBy: raw.reviewedBy?.name ?? null,
    reviewedAt: raw.reviewedAt ?? null,
    createdAt: raw.createdAt,
  };
}

export function mapRankingSessionDetail(raw: any): RankingSessionDetail {
  return {
    session: mapRankingSession(raw.session),
    registrations: (raw.registrations ?? []).map(mapRankingRegistration),
    payments: (raw.payments ?? []).map(mapRankingPayment),
    chapters: (raw.chapters ?? []).map((c: any) => ({
      chapter: named(c.chapter),
      church: named(c.church),
      candidates: c.candidates ?? 0,
      fees: c.fees,
    })),
    summary: raw.summary,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
