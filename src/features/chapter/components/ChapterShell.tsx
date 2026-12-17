import { useMemo } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import type { ShellConfig } from "@/components/layout/types";
import { isFeatureEnabled } from "@/config/features";
import { AreaSwitch } from "@/components/shared/AreaSwitch";
import { NotificationBell } from "@/components/shared/NotificationBell";
import { signOutEverywhere } from "@/lib/auth/session";
import { useChapterProfile } from "../api/auth";
import { chapterNotifications } from "../api/notifications";
import { useChapterSession } from "../store/useChapterSession";
import { PORTAL_ROLE_LABELS } from "../types";
import { ChapterAuthGuard } from "./ChapterAuthGuard";
import { chapterAccountLinks, chapterNavGroups, isChapterNavActive } from "./nav";

/**
 * Layout for every signed-in chapter portal page. Used as a route element;
 * pages render in the <Outlet />.
 */
export function ChapterShell() {
  return (
    <ChapterAuthGuard>
      <ChapterFrame />
    </ChapterAuthGuard>
  );
}

function ChapterFrame() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profile = useChapterSession((s) => s.profile);

  // Keep the profile (and the counsellor's chapter list) fresh.
  useChapterProfile();

  const config = useMemo<ShellConfig>(() => {
    const role = profile?.role;
    return {
      area: "Chapter",
      homeHref: "/chapter",
      workspaceLabel: profile?.church?.name ?? "Chapter portal",
      storageKey: "pba.chapter.shell",
      isActive: isChapterNavActive,
      groups: chapterNavGroups.map((group) => ({
        ...group,
        items: group.items
          .filter((item) => !item.feature || isFeatureEnabled(item.feature))
          .filter((item) => !item.roles || (role && item.roles.includes(role)))
          .map(({ roles: _, feature: __, ...item }) => item),
      })).filter((group) => group.items.length > 0),
      account: {
        name: profile?.name ?? "Chapter user",
        email: profile?.email,
        role: role ? PORTAL_ROLE_LABELS[role] : "Chapter portal",
      },
      accountLinks: chapterAccountLinks,
      onSignOut: () => {
        signOutEverywhere();
        queryClient.clear();
        navigate("/login", { replace: true });
      },
    };
  }, [profile, queryClient, navigate]);

  return (
    <AppShell
      config={config}
      topbarActions={
        <>
          <AreaSwitch to="admin" />
          <NotificationBell hooks={chapterNotifications} />
        </>
      }
    >
      <Outlet />
    </AppShell>
  );
}
