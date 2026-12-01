/**
 * RAN numbers: the member ID from the Royal Ambassadors of Nigeria national
 * portal, e.g. "RAN/NAT-0012". The prefix is fixed; the digits can be any
 * length and leading zeros count ("RAN/NAT-0012" ≠ "RAN/NAT-12").
 * The API applies the same rules (pbara-api/src/helpers/ran-number.ts).
 *
 * When a member has a RAN number it is the ID shown first; the
 * association's member ID (PBARA-000123) becomes the secondary one.
 */

export const RAN_PREFIX = "RAN/NAT-";
export const RAN_MAX_DIGITS = 12;

const RAN_PATTERN = new RegExp(`^RAN/NAT-\\d{1,${RAN_MAX_DIGITS}}$`);

/** "ran/nat - 0012" or "0012" → "RAN/NAT-0012"; empty → null. Invalid input comes back tidied, not fixed. */
export function normalizeRanNumber(value: string | null | undefined): string | null {
  const compact = String(value ?? "").replace(/\s+/g, "").toUpperCase();
  if (!compact) return null;
  if (/^\d+$/.test(compact)) return `${RAN_PREFIX}${compact}`;
  return compact;
}

export const isValidRanNumber = (value: string | null | undefined) => RAN_PATTERN.test(normalizeRanNumber(value) ?? "");

/** The digits typed after the fixed prefix ("RAN/NAT-0012" → "0012"). */
export const ranDigits = (value: string | null | undefined) => {
  const normalized = normalizeRanNumber(value) ?? "";
  return normalized.startsWith(RAN_PREFIX) ? normalized.slice(RAN_PREFIX.length) : normalized;
};

type Numbered = { ranNumber?: string | null; memberId?: string | null };

/**
 * Which ID to show first. `primary` is the RAN number when set, otherwise
 * the association ID; `secondary` is the association ID shown beneath a
 * RAN number (null when there's no RAN number to sit under).
 */
export function memberNumbers(member: Numbered) {
  const ran = member.ranNumber || null;
  const association = member.memberId || null;
  return {
    primary: ran ?? association,
    secondary: ran ? association : null,
    isRan: Boolean(ran),
  };
}

/** One-line ID for plain text (exports, toasts): "RAN/NAT-0012", else the association ID, else `fallback`. */
export const primaryMemberNumber = (member: Numbered, fallback = "") => memberNumbers(member).primary ?? fallback;

// ─── Uniqueness check ──────────────────────────────────────────────────────

/** A RAN number that already belongs to someone. `owner` is null when the user may not see who. */
export interface RanConflict {
  ranNumber: string;
  owner: { id: string; fullName: string; chapterName: string | null; churchName: string | null; status: string } | null;
}

/**
 * Asks the API which numbers are taken. Each portal passes its own (chapter
 * or admin session); `scope` keeps their cached answers apart, since only
 * the admin side is told who holds a number.
 */
export interface RanChecker {
  scope: "chapter" | "admin";
  check: (ranNumbers: string[], excludeId?: string) => Promise<RanConflict[]>;
}

/** "Already registered to Tunde Ade (Grace Chapter)" / "...to a member in another chapter". */
export function ranConflictMessage(conflict: RanConflict) {
  if (!conflict.owner) return "Already registered to a member in another chapter.";
  const where = [conflict.owner.chapterName, conflict.owner.churchName].filter(Boolean).join(", ");
  return `Already registered to ${conflict.owner.fullName}${where ? ` (${where})` : ""}.`;
}
