import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mapRankingRecord,
  mapRankingSession,
  mapRankingSessionDetail,
  type RankingHistory,
  type RankingRecord,
  type RankingSession,
  type SessionInput,
} from "@/types/ranking";
import http from ".";

/** Ranking examination (ranking officers and super admins). */

export const rankingKeys = {
  all: ["ranking"] as const,
  sessions: ["ranking", "sessions"] as const,
  session: (id: string) => ["ranking", "session", id] as const,
  history: ["ranking", "history"] as const,
  records: (year?: number) => ["ranking", "records", year ?? "all"] as const,
};

export const useRankingSessions = (enabled = true) =>
  useQuery({
    queryKey: rankingKeys.sessions,
    enabled,
    queryFn: async () => ((await http.get("/ranking/sessions")).data as unknown[]).map(mapRankingSession),
  });

export const useRankingSession = (id: string | null) =>
  useQuery({
    queryKey: rankingKeys.session(id ?? ""),
    enabled: Boolean(id),
    queryFn: async () => mapRankingSessionDetail((await http.get(`/ranking/sessions/${id}`)).data),
  });

/** Every ranking change refreshes the sessions and the open session's details. */
function useRankingMutation<T, R = unknown>(fn: (vars: T) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: rankingKeys.all });
      // Publishing promotes members.
      qc.invalidateQueries({ queryKey: ["chapter-admin", "members"] });
    },
  });
}

export const useCreateRankingSession = () =>
  useRankingMutation(async (body: SessionInput) => mapRankingSession((await http.post("/ranking/sessions", body)).data));

export const useUpdateRankingSession = () =>
  useRankingMutation(async ({ id, ...body }: Partial<SessionInput> & { id: string }) =>
    mapRankingSession((await http.patch(`/ranking/sessions/${id}`, body)).data),
  );

export const useDeleteRankingSession = () =>
  useRankingMutation(async (id: string) => {
    await http.delete(`/ranking/sessions/${id}`);
  });

export const useSetRankingStage = () =>
  useRankingMutation(
    async ({
      id,
      stage,
    }: {
      id: string;
      stage: Extract<RankingSession["stage"], "registration_open" | "registration_closed" | "results_entry">;
    }) =>
      mapRankingSession((await http.post(`/ranking/sessions/${id}/stage`, { stage })).data),
  );

export const useRemoveRankingRegistration = () =>
  useRankingMutation(async (id: string) => {
    await http.delete(`/ranking/registrations/${id}`);
  });

export type ResultEntry = { attended: boolean; score?: number | null };

/** Saves results from the uploaded template, matched on candidate number. */
export const useRecordResults = () =>
  useRankingMutation(
    async ({ sessionId, rows }: { sessionId: string; rows: (ResultEntry & { candidateNumber: string })[] }) =>
      (await http.put(`/ranking/sessions/${sessionId}/results`, { rows })).data as { updated: number },
  );

export const useRecordResult = () =>
  useRankingMutation(async ({ registrationId, ...body }: ResultEntry & { registrationId: string }) => {
    await http.put(`/ranking/registrations/${registrationId}/result`, body);
  });

/** Publishes results: passers are promoted, marks lock and chapters are told. */
export const usePublishResults = () =>
  useRankingMutation(
    async (sessionId: string) =>
      (await http.post(`/ranking/sessions/${sessionId}/publish`)).data as {
        summary: { passed: number; failed: number; absent: number; promoted: number };
      },
  );

export const useSetAwardsShared = () =>
  useRankingMutation(async ({ id, shared }: { id: string; shared: boolean }) => {
    await http.post(`/ranking/sessions/${id}/awards`, { shared });
  });

/** Year-on-year results (published sessions and past records). */
export const useRankingHistory = (enabled = true) =>
  useQuery({
    queryKey: rankingKeys.history,
    enabled,
    queryFn: async () => (await http.get("/ranking/history")).data as RankingHistory,
  });

export const usePastRecords = (year?: number, enabled = true) =>
  useQuery({
    queryKey: rankingKeys.records(year),
    enabled,
    queryFn: async () => {
      const data = (await http.get("/ranking/records", { params: { year } })).data as {
        records: unknown[];
        years: { year: number; count: number }[];
      };
      return { records: data.records.map(mapRankingRecord) as RankingRecord[], years: data.years };
    },
  });

export type PastRecordInput = Omit<RankingRecord, "id" | "category">;

export const useUploadPastRecords = () =>
  useRankingMutation(
    async (rows: PastRecordInput[]) =>
      (await http.post("/ranking/records", { rows })).data as { saved: number; years: number[] },
  );

export const useDeletePastRecordsYear = () =>
  useRankingMutation(async (year: number) => {
    await http.delete(`/ranking/records/${year}`);
  });
