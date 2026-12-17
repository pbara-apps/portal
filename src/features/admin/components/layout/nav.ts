import type { ShellAccountLink, ShellNavItem } from "@/components/layout/types";
import type { FeatureKey } from "@/config/features";
import {
  LuLayoutDashboard,
  LuUsers,
  LuBriefcase,
  LuNetwork,
  LuNewspaper,
  LuCalendar,
  LuImage,
  LuMessageSquare,
  LuSettings,
  LuFileText,
  LuUser,
  LuShield,
  LuAward,
  LuClipboardList,
  LuClipboardCheck,
  LuMailPlus,
  LuMedal,
  LuUserCheck,
  LuTrophy,
  LuContact,
  LuWallet,
  LuCalendarCheck,
  LuMegaphone,
  LuKeyRound,
  LuGraduationCap,
} from "react-icons/lu";

export type AdminNavItem = Omit<ShellNavItem, "badge"> & {
  /** Switch in config/features.ts. Links without one (the dashboard) always show. */
  feature?: FeatureKey;
  /** Hidden from everyone except super admins. */
  superAdminOnly?: boolean;
  /** Only ranking officers and super admins. */
  rankingOnly?: boolean;
};

export type AdminNavGroup = { id: string; label: string; items: AdminNavItem[] };

/** Sidebar sections. Order here is the order shown. */
export const adminNavGroups: AdminNavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    items: [{ label: "Dashboard", href: "/admin", icon: LuLayoutDashboard }],
  },
  {
    id: "people",
    label: "People",
    items: [
      { label: "Members", href: "/admin/members", icon: LuContact, feature: "admin.members" },
      { label: "Recruitment Board", href: "/admin/recruitment", icon: LuUserCheck, feature: "admin.recruitment" },
    ],
  },
  {
    id: "organisation",
    label: "Organisation",
    items: [
      { label: "Churches & Chapters", href: "/admin/chapter", icon: LuNetwork, feature: "admin.churches" },
      { label: "Executives", href: "/admin/executive", icon: LuUsers, feature: "admin.executives" },
      { label: "Patrons", href: "/admin/patron", icon: LuAward, feature: "admin.patrons" },
      { label: "Offices", href: "/admin/office", icon: LuBriefcase, feature: "admin.offices" },
    ],
  },
  {
    id: "development",
    label: "Development",
    items: [
      { label: "Ranks", href: "/admin/ranks", icon: LuMedal, feature: "admin.ranks" },
      { label: "Achievements", href: "/admin/achievements", icon: LuTrophy, feature: "admin.achievements" },
      { label: "Ranking", href: "/admin/ranking", icon: LuGraduationCap, feature: "admin.ranking", rankingOnly: true },
    ],
  },
  {
    id: "programs",
    label: "Programs & Events",
    items: [
      { label: "Programs", href: "/admin/programs", icon: LuClipboardList, feature: "admin.programs" },
      { label: "Registrations", href: "/admin/registrations", icon: LuClipboardCheck, feature: "admin.registrations" },
      { label: "Events", href: "/admin/event", icon: LuCalendar, feature: "admin.events" },
      { label: "Chapter Activity", href: "/admin/activity", icon: LuCalendarCheck, feature: "admin.activity" },
    ],
  },
  {
    id: "finance",
    label: "Finance",
    items: [{ label: "Dues & Levies", href: "/admin/dues", icon: LuWallet, feature: "admin.dues" }],
  },
  {
    id: "communication",
    label: "Communication",
    items: [
      { label: "Announcements", href: "/admin/announcements", icon: LuMegaphone, feature: "admin.announcements" },
      { label: "Messages", href: "/admin/messages", icon: LuMessageSquare, feature: "admin.messages" },
      { label: "Subscribers", href: "/admin/subscribers", icon: LuMailPlus, feature: "admin.subscribers" },
    ],
  },
  {
    id: "media",
    label: "Media",
    items: [
      { label: "News", href: "/admin/news", icon: LuNewspaper, feature: "admin.news" },
      { label: "Gallery", href: "/admin/gallery", icon: LuImage, feature: "admin.gallery" },
    ],
  },
  {
    id: "system",
    label: "System",
    items: [
      { label: "Accounts", href: "/admin/accounts", icon: LuKeyRound, feature: "admin.accounts", superAdminOnly: true },
      { label: "Administrative", href: "/admin/administrative", icon: LuShield, feature: "admin.administrative" },
      { label: "Audit Log", href: "/admin/audit", icon: LuFileText, feature: "admin.audit" },
      { label: "Settings", href: "/admin/settings", icon: LuSettings, feature: "admin.settings" },
    ],
  },
];

/** Account menu links (also searchable with ⌘K). */
export const adminAccountLinks: ShellAccountLink[] = [
  { label: "Profile", href: "/admin/profile", icon: LuUser },
];

export function isNavActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(href + "/");
}
