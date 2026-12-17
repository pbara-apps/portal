import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mapMember, type RawMember } from "@/features/chapter/lib/mappers";
import type { CredentialDelivery, MemberPayload, MemberType } from "@/features/chapter/types";
import type { RanChecker, RanConflict } from "@/features/chapter/lib/ran-number";
import type {
  AdminChapterRow,
  ChapterRequest,
  CounsellorAccount,
  DuplicateMatch,
  RecruitmentRequest,
  ReviewResult,
} from "@/types/chapter-admin";
import { type RawAchievement, mapAchievement } from "@/types/achievement";
import { mapTransfer } from "@/types/transfer";
import http from ".";

/**
 * Admin-side hooks for chapter administration:
 * church counsellor logins and the Recruitment Board.
 */
export const chapterAdminKeys = {
  counsellor: (churchId: string) => ["chapter-admin", "counsellor", churchId] as const,
  recruitment: (params: object) => ["chapter-admin", "recruitment", params] as const,
  recruitmentAll: ["chapter-admin", "recruitment"] as const,
  pendingCount: ["chapter-admin", "recruitment-pending-count"] as const,
};

// ─── Church counsellor ──────────────────────────────────────────────────────

export const useCounsellor = (churchId: string | null) =>
  useQuery({
    queryKey: chapterAdminKeys.counsellor(churchId ?? ""),
    enabled: Boolean(churchId),
    queryFn: async () => {
      const res = await http.get(`/chapter-admin/churches/${churchId}/counsellor`);
      return (res.data ?? null) as CounsellorAccount | null;
    },
  });

export const useAssignCounsellor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      churchId,
      ...body
    }: {
      churchId: string;
      name: string;
      email: string;
      phone: string;
      photo?: string | null;
      /** Chapter the counsellor counts in. Empty → the church's default chapter. */
      chapterId?: string | null;
    }) => {
      const res = await http.put(`/chapter-admin/churches/${churchId}/counsellor`, body);
      return res.data as CredentialDelivery & { account: CounsellorAccount; replaced: boolean };
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: chapterAdminKeys.counsellor(vars.churchId) });
      qc.invalidateQueries({ queryKey: ["chapters"] });
      qc.invalidateQueries({ queryKey: ["chapter-admin", "members"] });
    },
  });
};

export const useResendCounsellorPassword = () =>
  useMutation({
    mutationFn: async (churchId: string) => {
      const res = await http.post(`/chapter-admin/churches/${churchId}/counsellor/resend-password`);
      return res.data as CredentialDelivery;
    },
  });

// ─── Recruitment Board ─────────────────────────────────────────────────────

export type RecruitmentParams = {
  status: "pending" | "rejected";
  search?: string;
  churchId?: string;
  /** "only" lists just the members with a possible duplicate. */
  duplicates?: "only";
  page?: number;
  limit?: number;
};

/** One page of requests, the total matching the filters, and how many have possible duplicates. */
export const useRecruitmentRequests = (params: RecruitmentParams) =>
  useQuery({
    queryKey: chapterAdminKeys.recruitment(params),
    queryFn: async () => {
      const res = await http.get("/chapter-admin/recruitment", { params });
      const data = res.data as {
        items: (RawMember & { duplicates: DuplicateMatch[] })[];
        total: number;
        duplicateTotal: number;
      };
      return {
        items: data.items.map((raw): RecruitmentRequest => ({ ...mapMember(raw), duplicates: raw.duplicates ?? [] })),
        total: data.total,
        duplicateTotal: data.duplicateTotal ?? 0,
      };
    },
    // Keep the current page on screen while the next one loads.
    placeholderData: (previous) => previous,
  });

/** Members awaiting review — shown as the sidebar badge. */
export const useRecruitmentPendingCount = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: chapterAdminKeys.pendingCount,
    queryFn: async () => {
      const res = await http.get("/chapter-admin/recruitment/pending-count");
      return (res.data ?? 0) as number;
    },
    refetchInterval: 60_000,
  });

function useReviewMutation<TBody>(path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: TBody) => {
      const res = await http.post(`/chapter-admin/recruitment/${path}`, body);
      return res.data as ReviewResult;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: chapterAdminKeys.recruitmentAll });
      qc.invalidateQueries({ queryKey: chapterAdminKeys.pendingCount });
    },
  });
}

export const useApproveMembers = () => useReviewMutation<{ ids: string[] }>("approve");
export const useRejectMembers = () => useReviewMutation<{ ids: string[]; note: string }>("reject");
export const useRequestMemberChanges = () =>
  useReviewMutation<{ ids: string[]; note: string }>("request-changes");

// ─── Chapters and new-chapter requests ─────────────────────────────────────

type RawRef = { _id?: string; name?: string; email?: string } | null | undefined;
const toRef = (r: RawRef) => (r && r._id ? { id: r._id, name: r.name ?? "" } : null);

/** Active chapters, optionally of one church. */
export const useAdminChapters = (churchId?: string | null) =>
  useQuery({
    queryKey: ["chapter-admin", "chapters", churchId ?? "all"],
    queryFn: async () => {
      const res = await http.get("/chapter-admin/chapters", { params: churchId ? { churchId } : undefined });
      type Raw = Omit<AdminChapterRow, "church"> & { church: RawRef };
      return ((res.data ?? []) as Raw[]).map((c): AdminChapterRow => ({ ...c, church: toRef(c.church) }));
    },
  });

export const useChapterRequests = (status: "pending" | "rejected") =>
  useQuery({
    queryKey: ["chapter-admin", "chapter-requests", status],
    queryFn: async () => {
      const res = await http.get("/chapter-admin/chapter-requests", { params: { status } });
      type RawMember = {
        _id: string;
        fullName: string;
        memberId?: string | null;
        ranNumber?: string | null;
        photo?: string | null;
        status: string;
        chapter?: RawRef;
        rank?: RawRef;
      };
      type Raw = {
        _id: string;
        name: string;
        status: ChapterRequest["status"];
        church: RawRef;
        requestedBy: RawRef;
        reviewNote?: string | null;
        createdAt: string;
        churchActiveMembers: number;
        members: RawMember[];
      };
      return ((res.data ?? []) as Raw[]).map(
        (r): ChapterRequest => ({
          id: r._id,
          name: r.name,
          status: r.status,
          church: toRef(r.church),
          requestedBy: r.requestedBy ? { name: r.requestedBy.name ?? "", email: r.requestedBy.email ?? "" } : null,
          reviewNote: r.reviewNote ?? null,
          createdAt: r.createdAt,
          churchActiveMembers: r.churchActiveMembers,
          members: r.members.map((m) => ({
            id: m._id,
            fullName: m.fullName,
            memberId: m.memberId ?? null,
            ranNumber: m.ranNumber ?? null,
            photo: m.photo ?? null,
            status: m.status,
            chapterName: m.chapter?.name ?? null,
            rankName: m.rank?.name ?? null,
          })),
        }),
      );
    },
  });

function useChapterRequestMutation<T>(fn: (vars: T) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["chapter-admin"] }),
  });
}

export const useApproveChapterRequest = () =>
  useChapterRequestMutation((id: string) => http.post(`/chapter-admin/chapter-requests/${id}/approve`));

export const useRejectChapterRequest = () =>
  useChapterRequestMutation(({ id, note }: { id: string; note: string }) =>
    http.post(`/chapter-admin/chapter-requests/${id}/reject`, { note }),
  );

// ─── Achievements (read only) ──────────────────────────────────────────────

export const useAdminAchievements = (filter: { churchId?: string; year?: number }) =>
  useQuery({
    queryKey: ["chapter-admin", "achievements", filter],
    queryFn: async () => {
      const res = await http.get("/chapter-admin/achievements", { params: filter });
      return ((res.data ?? []) as RawAchievement[]).map(mapAchievement);
    },
  });

// ─── Member directory ──────────────────────────────────────────────────────

export type AdminMemberQuery = {
  search?: string;
  churchId?: string;
  chapterId?: string;
  rankId?: string;
  status?: "active" | "inactive" | "transferred";
  memberType?: MemberType;
  page?: number;
  limit?: number;
};

async function fetchMembers(params: AdminMemberQuery) {
  const res = await http.get("/chapter-admin/members", { params });
  const data = res.data as { items: RawMember[]; total: number };
  return { items: data.items.map(mapMember), total: data.total };
}

export const useAdminMembers = (params: AdminMemberQuery) =>
  useQuery({
    queryKey: ["chapter-admin", "members", params],
    queryFn: () => fetchMembers(params),
    placeholderData: (previous) => previous,
  });

/** Every member matching the filters (for Excel export). */
export const fetchAllMembers = async (params: AdminMemberQuery) =>
  (await fetchMembers({ ...params, page: 1, limit: 5000 })).items;

export const useAdminMember = (id: string | null) =>
  useQuery({
    queryKey: ["chapter-admin", "members", "detail", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const res = await http.get(`/chapter-admin/members/${id}`);
      return mapMember(res.data as RawMember);
    },
  });

/** Adds members to a chapter. They start pending, on the Recruitment Board. */
export const useAdminAddMembers = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { chapterId: string; members: MemberPayload[] }) => {
      const res = await http.post("/chapter-admin/members", body);
      return ((res.data ?? []) as RawMember[]).map(mapMember);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["chapter-admin"] }),
  });
};

/** Uploads a member photo with the admin session; resolves with its URL. */
export const useAdminUploadMemberPhoto = () =>
  useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append("file", file);
      form.append("folder", "member-photos");
      const res = await http.post("/upload/", form);
      return (res.data as { url: string }).url;
    },
  });

/** Which RAN numbers are taken, and by whom. */
export const adminRanChecker: RanChecker = {
  scope: "admin",
  check: async (ranNumbers, excludeId) =>
    ((await http.post("/chapter-admin/members/ran-check", { ranNumbers, excludeId })).data ?? []) as RanConflict[],
};

export const useAdminUpdateMember = () =>
  useChapterRequestMutation(({ id, body }: { id: string; body: Partial<MemberPayload> }) =>
    http.patch(`/chapter-admin/members/${id}`, body),
  );

export const useAdminSetMemberStatus = () =>
  useChapterRequestMutation(
    ({ id, status, reason }: { id: string; status: "active" | "inactive"; reason?: string | null }) =>
      http.patch(`/chapter-admin/members/${id}/status`, { status, reason }),
  );

// ─── Dashboard overview ────────────────────────────────────────────────────

export interface MembershipOverview {
  activeMembers: number;
  pendingApprovals: number;
  activeChapters: number;
  pendingChapterRequests: number;
  byRank: { name: string; count: number }[];
  growth: { year: number; month: number; newMembers: number }[];
}

export const useMembershipOverview = () =>
  useQuery({
    queryKey: ["chapter-admin", "overview"],
    queryFn: async () => {
      const res = await http.get("/chapter-admin/overview");
      return res.data as MembershipOverview;
    },
  });

// ─── Transfers ─────────────────────────────────────────────────────────────

export const useAdminTransfers = (status: "pending" | "approved" | "rejected", enabled = true) =>
  useQuery({
    queryKey: ["chapter-admin", "transfers", status],
    enabled,
    queryFn: async () =>
      ((await http.get("/chapter-admin/transfers", { params: { status } })).data as unknown[]).map(mapTransfer),
  });

export const useApproveTransfer = () =>
  useChapterRequestMutation((id: string) => http.post(`/chapter-admin/transfers/${id}/approve`));

export const useRejectTransfer = () =>
  useChapterRequestMutation(({ id, note }: { id: string; note: string }) =>
    http.post(`/chapter-admin/transfers/${id}/reject`, { note }),
  );

/** Recruitment Board: "same person, moved" — merge the new entry into the existing member. */
export const useMergeDuplicate = () =>
  useChapterRequestMutation(({ pendingId, existingId }: { pendingId: string; existingId: string }) =>
    http.post(`/chapter-admin/recruitment/${pendingId}/merge`, { existingId }),
  );
