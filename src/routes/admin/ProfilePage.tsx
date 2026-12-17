import { Skeleton } from "@heroui/react";
import { useState, type ReactNode } from "react";
import type { IconType } from "react-icons";
import {
  LuBadgeCheck,
  LuCalendarRange,
  LuCheck,
  LuCopy,
  LuLayoutGrid,
  LuLock,
  LuMinus,
  LuPencil,
  LuRefreshCw,
  LuShieldCheck,
} from "react-icons/lu";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusPill, type StatusTone } from "@/components/shared/StatusPill";
import { ViewTabs } from "@/components/shared/ViewTabs";
import { successToast } from "@/components/shared/toast-notification";
import { Button } from "@/components/ui/button";
import { isFeatureEnabled } from "@/config/features";
import { adminNavGroups } from "@/features/admin/components/layout/nav";
import useCurrentUser from "@/hooks/useCurrentUser";
import { useProfile } from "@/lib/api/auth";
import { cn } from "@/lib/utils";
import { useDrawer } from "@/store/useDrawer";
import type { UserType } from "@/types/user";
import { ROLE_LABELS, canAccess, canManageDirectorDesk, canWriteAdminContent, isSuperAdmin } from "@/types/user";

const STATUS: Record<NonNullable<UserType["status"]>, { label: string; tone: StatusTone }> = {
  active: { label: "Active", tone: "success" },
  inactive: { label: "Inactive", tone: "neutral" },
  completed: { label: "Service completed", tone: "neutral" },
};

type Tab = "access" | "office" | "about";

function initials(name?: string) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return parts.length ? `${parts[0][0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase() : "AD";
}

const clean = (v?: string | null) => (v && v.trim() && v !== "—" ? v : null);

const servicePeriod = (u: UserType) => (u.startYear ? `${u.startYear} – ${u.endYear ?? "present"}` : null);

/** Label-over-value tile on a soft fill, with an optional copy button. */
function Field({ label, value, copy }: { label: string; value?: string | null; copy?: boolean }) {
  const shown = clean(value);
  const handleCopy = async () => {
    if (!shown) return;
    await navigator.clipboard.writeText(shown);
    successToast(`${label} copied.`);
  };
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-lg bg-surface-secondary/70 px-3.5 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-muted">{label}</p>
        <p className={cn("truncate text-sm", shown ? "font-medium text-foreground" : "text-muted")}>
          {shown ?? "Not set"}
        </p>
      </div>
      {copy && shown ? (
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${label.toLowerCase()}`}
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-focus"
        >
          <LuCopy size={15} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  note,
  children,
}: {
  icon: IconType;
  label: string;
  value: ReactNode;
  note?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-border bg-surface p-4 shadow-[var(--surface-shadow)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-2xl font-semibold tabular-nums tracking-tight text-foreground sm:text-[28px]">{value}</p>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/[0.06] text-primary">
          <Icon size={16} aria-hidden />
        </span>
      </div>
      <p className="mt-1 text-sm font-medium text-foreground">{label}</p>
      {note ? <p className="mt-0.5 truncate text-xs text-muted">{note}</p> : null}
      {children}
    </div>
  );
}

/** One read-only permission line: what the account can do, and why. */
function CapabilityRow({ title, detail, on }: { title: string; detail: string; on: boolean }) {
  return (
    <li className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0">
      <span
        aria-hidden
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-full",
          on ? "bg-success/10 text-success" : "bg-default text-muted",
        )}
      >
        {on ? <LuCheck size={14} /> : <LuMinus size={14} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-xs text-muted">{detail}</p>
      </div>
      <StatusPill tone={on ? "success" : "neutral"} label={on ? "Yes" : "No"} />
    </li>
  );
}

/** Your own executive profile and what you can do in the admin portal. */
export default function AdminProfilePage() {
  const storedUser = useCurrentUser((s) => s.user);
  const openDrawer = useDrawer((s) => s.openDrawer);
  const { data: profile, isLoading, isError, refetch, isRefetching } = useProfile(true);
  const [tab, setTab] = useState<Tab>("access");
  const user = profile ?? storedUser;

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader title="Your profile" description="Your account and executive profile from the association directory." />

      {isLoading && !user ? (
        <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Skeleton className="h-[460px] rounded-2xl" />
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <Skeleton className="h-32 rounded-xl" />
              <Skeleton className="h-32 rounded-xl" />
              <Skeleton className="h-32 rounded-xl" />
            </div>
            <Skeleton className="h-80 rounded-xl" />
          </div>
        </div>
      ) : isError && !user ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState
            tone="danger"
            title="We couldn't load your profile"
            action={
              <Button type="button" variant="outline" onClick={() => refetch()} loading={isRefetching}>
                <LuRefreshCw size={15} aria-hidden />
                Try again
              </Button>
            }
          />
        </div>
      ) : user ? (
        <ProfileBody user={user} tab={tab} onTab={setTab} onEdit={() => openDrawer("edit-profile", { body: user })} />
      ) : null}
    </div>
  );
}

function ProfileBody({
  user,
  tab,
  onTab,
  onEdit,
}: {
  user: UserType;
  tab: Tab;
  onTab: (t: Tab) => void;
  onEdit: () => void;
}) {
  const canWrite = canWriteAdminContent(user.role);
  const superAdmin = isSuperAdmin(user.role);
  const subtitle = [clean(user.officeName), clean(user.rankName)].filter(Boolean).join(" · ") || "No office assigned";

  // Pages switched on for the portal, and whether this account can open each.
  const pageGroups = adminNavGroups
    .map((g) => ({
      ...g,
      items: g.items
        .filter((i) => i.feature && isFeatureEnabled(i.feature))
        .map((i) => ({ ...i, open: i.superAdminOnly ? superAdmin : canAccess(user, i.feature as string) })),
    }))
    .filter((g) => g.items.length > 0);
  const allPages = pageGroups.flatMap((g) => g.items);
  const openCount = allPages.filter((p) => p.open).length;

  const duties = [user.isFinance && "Finance officer", user.isRanking && "Ranking officer"].filter(Boolean) as string[];
  const years = user.startYear ? Math.max(0, (user.endYear ?? new Date().getFullYear()) - user.startYear) : null;

  const tabs: { id: Tab; label: string }[] = [
    { id: "access", label: "Access" },
    { id: "office", label: "Office & assignment" },
    ...(clean(user.description) ? [{ id: "about" as const, label: "About" }] : []),
  ];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside
        aria-label="Profile summary"
        className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--surface-shadow)] sm:p-6 lg:sticky lg:top-24"
      >
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            {user.image ? (
              <img
                src={user.image}
                alt=""
                className="size-24 rounded-full object-cover shadow-[0_8px_24px_-8px_rgb(5_6_31/0.35)] ring-3 ring-primary"
              />
            ) : (
              <span
                aria-hidden
                className="flex size-24 items-center justify-center rounded-full bg-primary text-3xl font-semibold text-gold shadow-[0_8px_24px_-8px_rgb(5_6_31/0.35)] ring-4 ring-surface"
              >
                {initials(user.name)}
              </span>
            )}
            <button
              type="button"
              onClick={onEdit}
              aria-label="Edit profile"
              className="absolute -right-0.5 bottom-0.5 flex size-8 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-sm transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-focus motion-reduce:transition-none"
            >
              <LuPencil size={13} aria-hidden />
            </button>
          </div>

          <h2 className="mt-4 max-w-full truncate text-xl font-semibold tracking-tight text-foreground">{user.name}</h2>
          <p className="mt-0.5 max-w-full truncate text-sm text-muted">{subtitle}</p>

          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {user.status ? <StatusPill {...STATUS[user.status]} /> : null}
            <span className="rounded-full bg-primary/[0.07] px-2 py-0.5 text-xs font-medium text-primary">
              {user.role ? ROLE_LABELS[user.role] : "Admin"}
            </span>
            {duties.map((d) => (
              <span
                key={d}
                className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-xs font-medium text-[#7a5f0c]"
              >
                <LuBadgeCheck size={12} aria-hidden />
                {d}
              </span>
            ))}
          </div>

          <Button type="button" className="mt-5 w-full" onClick={onEdit}>
            <LuPencil size={15} aria-hidden />
            Edit profile
          </Button>
        </div>

        <div className="mt-5 space-y-2">
          <Field label="Email" value={user.email} copy />
          <Field label="Phone" value={user.phone} copy />
          <Field label="Church" value={user.churchName} />
          <Field label="Chapter" value={user.chapterName} />
        </div>
      </aside>

      <div className="min-w-0 space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            icon={LuCalendarRange}
            label="Years of service"
            value={years ?? "—"}
            note={servicePeriod(user) ?? "Service period not set"}
          />
          <StatCard
            icon={LuLayoutGrid}
            label="Pages you can open"
            value={
              <>
                {openCount}
                <span className="text-base font-medium text-muted"> / {allPages.length}</span>
              </>
            }
          >
            <div
              role="progressbar"
              aria-label="Share of admin pages you can open"
              aria-valuemin={0}
              aria-valuemax={allPages.length}
              aria-valuenow={openCount}
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-tertiary"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
                style={{ width: `${allPages.length ? (openCount / allPages.length) * 100 : 0}%` }}
              />
            </div>
          </StatCard>
          <StatCard
            icon={LuShieldCheck}
            label="Duties"
            value={duties.length}
            note={duties.length ? duties.join(" · ") : "No finance or ranking duty"}
          />
        </div>

        <section aria-label="Profile details" className="rounded-xl border border-border bg-surface shadow-[var(--surface-shadow)]">
          <div className="border-b border-separator px-4 pt-3 sm:px-5">
            <ViewTabs aria-label="Profile sections" tabs={tabs} value={tab} onChange={onTab} className="-mb-px" />
          </div>

          <div className="p-4 sm:p-5">
            {tab === "access" ? (
              <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                <div>
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">What you can do</h3>
                  <ul className="divide-y divide-separator">
                    <CapabilityRow
                      title="Edit content"
                      detail={canWrite ? "Create, edit and delete on the pages you can open" : "You can view, not change"}
                      on={canWrite}
                    />
                    <CapabilityRow
                      title="Director's Desk"
                      detail="Write the message shown on the website"
                      on={canManageDirectorDesk(user.role)}
                    />
                    <CapabilityRow title="Verify payments" detail="Finance officers confirm chapter payments" on={!!user.isFinance} />
                    <CapabilityRow title="Run ranking" detail="Ranking officers manage sessions and results" on={!!user.isRanking} />
                  </ul>
                </div>

                <div>
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Pages</h3>
                  <div className="space-y-3">
                    {pageGroups.map((g) => (
                      <div key={g.id}>
                        <p className="mb-1.5 text-[11px] text-muted">{g.label}</p>
                        <ul className="flex flex-wrap gap-1.5">
                          {g.items.map(({ label, icon: Icon, open }) => (
                            <li
                              key={label}
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs",
                                open
                                  ? "border-border bg-surface font-medium text-foreground"
                                  : "border-dashed border-border text-muted",
                              )}
                            >
                              {open ? Icon ? <Icon size={13} aria-hidden /> : null : <LuLock size={12} aria-hidden />}
                              {label}
                              {open ? null : <span className="sr-only">(not available to you)</span>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                  {!superAdmin && openCount < allPages.length ? (
                    <p className="mt-4 text-xs text-muted">Need a locked page? Ask a super admin to change Roles & access.</p>
                  ) : null}
                </div>
              </div>
            ) : tab === "office" ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Office" value={user.officeName} />
                <Field label="Rank" value={user.rankName} />
                <Field label="Public title" value={user.title} />
                <Field label="Service period" value={servicePeriod(user)} />
                <Field label="Church" value={user.churchName} />
                <Field label="Chapter" value={user.chapterName} />
              </div>
            ) : (
              <p className="max-w-prose text-sm leading-relaxed text-foreground/90">{user.description}</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
