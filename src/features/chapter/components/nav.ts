import {
  LuAward,
  LuCalendarCheck,
  LuClipboardCheck,
  LuClipboardList,
  LuGraduationCap,
  LuKeyRound,
  LuLayers,
  LuLayoutDashboard,
  LuMegaphone,
  LuUserCog,
  LuUsers,
  LuWallet,
} from "react-icons/lu";
import type { ShellAccountLink, ShellNavItem } from "@/components/layout/types";
import type { FeatureKey } from "@/config/features";
import type { PortalRole } from "../types";

export type ChapterNavItem = ShellNavItem & {
  /** Switch in config/features.ts. Links without one (the dashboard) always show. */
  feature?: FeatureKey;
  /** Limits the link to these roles (default: everyone). */
  roles?: PortalRole[];
};

export type ChapterNavGroup = { id: string; label: string; items: ChapterNavItem[] };

/** Sidebar sections. Order here is the order shown. */
export const chapterNavGroups: ChapterNavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    items: [{ label: "Dashboard", href: "/chapter", icon: LuLayoutDashboard }],
  },
  {
    id: "members",
    label: "Members",
    items: [
      { label: "Members", href: "/chapter/members", icon: LuUsers, feature: "chapter.members" },
      { label: "Census", href: "/chapter/census", icon: LuClipboardCheck, feature: "chapter.census" },
    ],
  },
  {
    id: "activities",
    label: "Activities",
    items: [
      { label: "Programs", href: "/chapter/programs", icon: LuClipboardList, feature: "chapter.programs" },
      { label: "Meetings", href: "/chapter/meetings", icon: LuCalendarCheck, feature: "chapter.meetings" },
      { label: "Achievements", href: "/chapter/achievements", icon: LuAward, feature: "chapter.achievements" },
      { label: "Ranking", href: "/chapter/ranking", icon: LuGraduationCap, feature: "chapter.ranking" },
    ],
  },
  {
    id: "communication",
    label: "Communication",
    items: [
      { label: "Announcements", href: "/chapter/announcements", icon: LuMegaphone, feature: "chapter.announcements" },
    ],
  },
  {
    id: "finance",
    label: "Finance",
    items: [{ label: "Dues & Levies", href: "/chapter/dues", icon: LuWallet, feature: "chapter.dues" }],
  },
  {
    id: "church",
    label: "Church",
    items: [
      { label: "Chapters", href: "/chapter/chapters", icon: LuLayers, feature: "chapter.chapters", roles: ["counsellor"] },
      {
        label: "Chapter Officers",
        href: "/chapter/officers",
        icon: LuUserCog,
        feature: "chapter.officers",
        roles: ["counsellor"],
      },
    ],
  },
];

/** Account menu links (also searchable with ⌘K). */
export const chapterAccountLinks: ShellAccountLink[] = [
  { label: "Change password", href: "/chapter/change-password", icon: LuKeyRound },
];

/** Which link is active. The dashboard only matches its own path. */
export function isChapterNavActive(pathname: string, href: string) {
  if (href === "/chapter") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
