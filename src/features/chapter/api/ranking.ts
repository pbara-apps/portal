import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mapFeeBill,
  mapRankingRegistration,
  mapRankingSession,
  type RankingFeeBill,
  type RankingRegistration,
  type RankingSession,
} from "@/types/ranking";
import chapterHttp from "./http";

const key = ["chapter-portal", "ranking"] as const;

export interface PortalRankingOverview {
  session: RankingSession | null;
  /** Registration is open and the deadline hasn't passed. */
  canRegister: boolean;
  registrations: RankingRegistration[];
  bills: (RankingFeeBill & { chapterId: string })[];
}

/** An ambassador as the registration drawer sees him. */
export interface EligibleAmbassador {
  id: string;
  fullName: string;
  memberId: string | null;
  ranNumber: string | null;
  photo: string | null;
  lastRank: { id: string; name: string } | null;
  examRank: { id: string; name: string } | null;
  candidateNumber: string | null;
  /** registered · top_rank (nothing left to sit for) · needs_rank (pick his last rank) · eligible */
  status: "registered" | "top_rank" | "needs_rank" | "eligible";
}

export interface RankLadderStep {
  id: string;
  name: string;
  order: number;
}

/** The session chapters should see, with this chapter's candidates and fee bills. */
export const usePortalRanking = (chapterId?: string) =>
  useQuery({
    queryKey: [...key, "overview", chapterId ?? "all"],
    queryFn: async (): Promise<PortalRankingOverview> => {
      const raw = (await chapterHttp.get("/ranking", { params: { chapterId } })).data as {
        session: unknown;
        canRegister?: boolean;
        registrations: unknown[];
        bills: { chapter?: { _id?: string } | string }[];
      };
      return {
        session: raw.session ? mapRankingSession(raw.session) : null,
        canRegister: raw.canRegister === true,
        registrations: raw.registrations.map(mapRankingRegistration),
        bills: raw.bills.map((b) => ({
          ...mapFeeBill(b)!,
          chapterId: String(typeof b.chapter === "object" ? b.chapter?._id : b.chapter),
        })),
      };
    },
  });

/** A chapter's active ambassadors for the open session, and the rank ladder. */
export const useEligibleAmbassadors = (chapterId: string, enabled: boolean) =>
  useQuery({
    queryKey: [...key, "eligible", chapterId],
    enabled: enabled && Boolean(chapterId),
    queryFn: async () =>
      (await chapterHttp.get("/ranking/eligible", { params: { chapterId } })).data as {
        ladder: RankLadderStep[];
        members: EligibleAmbassador[];
      },
  });

function useRankingMutation<T, R = unknown>(fn: (vars: T) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key });
      // Bills and members change too (fee bill, corrected ranks).
      qc.invalidateQueries({ queryKey: ["chapter-portal", "dues"] });
      qc.invalidateQueries({ queryKey: ["chapter-portal", "members"] });
    },
  });
}

export const useRegisterCandidates = () =>
  useRankingMutation(
    async (body: { chapterId: string; entries: { memberId: string; lastRankId?: string | null }[] }) =>
      (await chapterHttp.post("/ranking/registrations", body)).data as { registered: number },
  );

export const useWithdrawCandidate = () =>
  useRankingMutation(async (id: string) => {
    await chapterHttp.delete(`/ranking/registrations/${id}`);
  });
