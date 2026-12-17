import type { BillStatus } from "./finance";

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
  /** True once the fee levy exists (registration opened with a fee). */
  hasLevy: boolean;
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
  registeredBy: string | null;
  createdAt: string;
}

export interface RankingFeeBill {
  id: string;
  amountDue: number;
  amountPaid: number;
  balance: number;
  pendingAmount: number;
  status: BillStatus;
}

export interface RankingChapterRow {
  chapter: Named;
  church: Named;
  candidates: number;
  bill: RankingFeeBill | null;
}

export interface RankingSummary {
  candidates: number;
  chapters: number;
  byRank: { rank: string; order: number; count: number }[];
  fees: { expected: number; collected: number; outstanding: number };
}

export interface RankingSessionDetail {
  session: RankingSession;
  registrations: RankingRegistration[];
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
    hasLevy: Boolean(raw.due),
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
    registeredBy: raw.registeredBy?.name ?? null,
    createdAt: raw.createdAt,
  };
}

export function mapFeeBill(raw: any): RankingFeeBill | null {
  if (!raw) return null;
  return {
    id: idOf(raw),
    amountDue: raw.amountDue ?? 0,
    amountPaid: raw.amountPaid ?? 0,
    balance: raw.balance ?? 0,
    pendingAmount: raw.pendingAmount ?? 0,
    status: raw.status,
  };
}

export function mapRankingSessionDetail(raw: any): RankingSessionDetail {
  return {
    session: mapRankingSession(raw.session),
    registrations: (raw.registrations ?? []).map(mapRankingRegistration),
    chapters: (raw.chapters ?? []).map((c: any) => ({
      chapter: named(c.chapter),
      church: named(c.church),
      candidates: c.candidates ?? 0,
      bill: mapFeeBill(c.bill),
    })),
    summary: raw.summary,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
