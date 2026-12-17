/**
 * Portal feature switches. One entry per page in the admin and chapter menus.
 *
 * `true`  → the page shows in the sidebar and ⌘K search and its URL opens.
 * `false` → the page is hidden everywhere and its URL sends the user to the dashboard.
 *
 * A few switches control a feature inside a page instead (marked below).
 *
 * Dashboards, Profile and Change password are always on and are not listed.
 */
const FEATURE_FLAGS = {
  // ── Admin · People
  "admin.members": true,
  "admin.recruitment": true,
  "admin.transfers": true, // Transfers button + drawer on Members
  // ── Admin · Organisation
  "admin.churches": true, // Churches & Chapters page
  "admin.executives": true,
  "admin.patrons": true,
  "admin.offices": true,
  // ── Admin · Development
  "admin.ranks": true,
  "admin.achievements": true,
  "admin.ranking": true, // Ranking examination (ranking officers + super admins)
  // ── Admin · Programs & Events
  "admin.programs": true,
  "admin.registrations": true,
  "admin.events": true,
  "admin.activity": true,
  // ── Admin · Finance
  "admin.dues": true,
  // ── Admin · Communication
  "admin.announcements": true,
  "admin.messages": true,
  "admin.subscribers": true,
  // ── Admin · Media
  "admin.news": true,
  "admin.gallery": true,
  // ── Admin · System
  "admin.accounts": true,
  "admin.administrative": true,
  "admin.audit": true,
  "admin.settings": true,

  // ── Chapter · Members
  "chapter.members": true,
  "chapter.census": true,
  "chapter.transfers": true, // Transfers button + drawer on Members
  // ── Chapter · Activities
  "chapter.programs": true,
  "chapter.meetings": true,
  "chapter.achievements": true,
  "chapter.ranking": true, // Ranking examination registration
  // ── Chapter · Communication
  "chapter.announcements": true,
  // ── Chapter · Finance
  "chapter.dues": true,
  // ── Chapter · Church (counsellors)
  "chapter.chapters": true,
  "chapter.officers": true,
} satisfies Record<string, boolean>;

export type FeatureKey = keyof typeof FEATURE_FLAGS;

/** The single place the app asks whether a feature is on. */
export function isFeatureEnabled(key: FeatureKey): boolean {
  return FEATURE_FLAGS[key];
}
