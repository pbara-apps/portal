export type ExecutiveRole = "super_admin" | "admin" | "editor" | "finance" | "viewer";

export interface UserType {
  id: string;
  name: string;
  email: string;
  role: ExecutiveRole;
  /** Financial Secretary / Treasurer: verifies or rejects chapter payments. */
  isFinance?: boolean;
  /** Ranking officer: runs the ranking examination. */
  isRanking?: boolean;
  /**
   * Admin pages this account can open, as the super admin set them on
   * Accounts › Roles & access. Undefined until the profile has loaded.
   */
  features?: string[];
  /** False until the one-time password has been replaced. */
  hasChangedPassword?: boolean;
  /** Linked executive profile, if this login belongs to an executive. */
  executiveId?: string | null;
  token: string;
  phone?: string;
  image?: string | null;
  title?: string;
  description?: string;
  officeId?: string;
  officeName?: string;
  churchId?: string;
  churchName?: string;
  chapterName?: string;
  rankId?: string | null;
  rankName?: string;
  status?: "active" | "inactive" | "completed";
  startYear?: number;
  endYear?: number | null;
}

export const EXECUTIVE_ROLES: ExecutiveRole[] = [
  "super_admin",
  "admin",
  "editor",
  "finance",
  "viewer",
];

export const ROLE_LABELS: Record<ExecutiveRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  editor: "Editor",
  finance: "Finance",
  viewer: "Viewer",
};

type FinanceActor = { role?: string | null; isFinance?: boolean } | null | undefined;

/** Creating, changing and reminding about dues/levies: finance officers and super admins. */
export function canManageDues(user: FinanceActor) {
  return !!user && (user.isFinance === true || user.role === "super_admin");
}

/** Verifying or rejecting chapter payments: finance officers only. */
export function canApprovePayments(user: FinanceActor) {
  return user?.isFinance === true;
}

/** The Ranking area: ranking officers and super admins. */
export function canManageRanking(user: { role?: string | null; isRanking?: boolean } | null | undefined) {
  return !!user && (user.isRanking === true || user.role === "super_admin");
}

/**
 * Whether the account can open an admin page (feature key, e.g. "admin.dues").
 * Super admins can open everything. While the list hasn't loaded, pages
 * stay open (the API still refuses what isn't allowed).
 */
export function canAccess(user: { role?: string | null; features?: string[] } | null | undefined, feature: string) {
  if (!user) return false;
  if (user.role === "super_admin" || !user.features) return true;
  return user.features.includes(feature);
}

export function isSuperAdmin(role?: string | null) {
  return role === "super_admin";
}

export function canManageDirectorDesk(role?: string | null) {
  return role === "super_admin" || role === "admin";
}

/** Setting a church's counsellor login (chapter portal access). */
export function canManageCounsellors(role?: string | null) {
  return role === "super_admin" || role === "admin";
}

export function canWriteAdminContent(role?: string | null) {
  return role === "super_admin" || role === "admin" || role === "editor";
}
