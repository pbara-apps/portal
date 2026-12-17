import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mapRankingSession,
  mapRankingSessionDetail,
  type RankingSession,
  type SessionInput,
} from "@/types/ranking";
import http from ".";

/** Ranking examination (ranking officers and super admins). */

export const rankingKeys = {
  all: ["ranking"] as const,
  sessions: ["ranking", "sessions"] as const,
  session: (id: string) => ["ranking", "session", id] as const,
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
    onSuccess: () => qc.invalidateQueries({ queryKey: rankingKeys.all }),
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
    async ({ id, stage }: { id: string; stage: Extract<RankingSession["stage"], "registration_open" | "registration_closed"> }) =>
      mapRankingSession((await http.post(`/ranking/sessions/${id}/stage`, { stage })).data),
  );

export const useRemoveRankingRegistration = () =>
  useRankingMutation(async (id: string) => {
    await http.delete(`/ranking/registrations/${id}`);
  });

export const useVerifyRankingPayment = () =>
  useRankingMutation(async (id: string) => {
    await http.post(`/ranking/payments/${id}/verify`);
  });

export const useRejectRankingPayment = () =>
  useRankingMutation(async ({ id, note }: { id: string; note: string }) => {
    await http.post(`/ranking/payments/${id}/reject`, { note });
  });
