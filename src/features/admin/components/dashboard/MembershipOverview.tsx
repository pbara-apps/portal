import { Skeleton } from "@heroui/react";
import { useState } from "react";
import { LuAward, LuClipboardCheck, LuNetwork, LuRefreshCw, LuSend, LuTrendingUp, LuUsers } from "react-icons/lu";
import { EmptyState } from "@/components/shared/EmptyState";
import { Panel } from "@/components/shared/Panel";
import { StatCard } from "@/components/shared/StatCard";
import { Button } from "@/components/ui/button";
import { useMembershipOverview, type MembershipOverview as Overview } from "@/lib/api/chapter-admin";
import { cn } from "@/lib/utils";
import { MONTHS } from "@/types/achievement";

type GrowthPoint = Overview["growth"][number];

const monthLabel = (p: GrowthPoint) => `${MONTHS[p.month - 1].slice(0, 3)} ${p.year}`;

/**
 * New members approved per month. Single series; each column is focusable so
 * the exact value is reachable by keyboard as well as by hover.
 */
function GrowthChart({ data }: { data: GrowthPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.newMembers));

  return (
    <figure className="min-w-0">
      <div className="relative h-44 sm:h-52">
        {/* Top gridline with the scale's ceiling so bar heights have a reference. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-separator">
          <span className="absolute -top-2 right-0 bg-surface pl-1.5 text-[10px] tabular-nums text-muted">{max}</span>
        </div>
        <ol className="relative flex h-full items-end gap-1 border-b border-border sm:gap-2" aria-label="New members per month">
          {data.map((d, i) => {
            const isActive = active === i;
            return (
              <li key={`${d.year}-${d.month}`} className="relative flex h-full min-w-0 flex-1 items-end justify-center">
                <button
                  type="button"
                  aria-label={`${monthLabel(d)}: ${d.newMembers} new member${d.newMembers === 1 ? "" : "s"}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className="group flex h-full w-full items-end justify-center rounded-t-md outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <span
                    className={cn(
                      "block w-full max-w-7 rounded-t-lg bg-primary transition-[opacity,height] duration-300 motion-reduce:transition-none",
                      active !== null && !isActive && "opacity-35",
                    )}
                    style={{ height: `${(d.newMembers / max) * 100}%`, minHeight: d.newMembers ? 3 : 0 }}
                  />
                </button>
                {isActive ? (
                  <span
                    role="presentation"
                    className={cn(
                      "pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-lg bg-primary px-2.5 py-1.5 text-[11px] text-white shadow-[var(--overlay-shadow)]",
                      i < 2 ? "left-0" : i > data.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2",
                    )}
                  >
                    {monthLabel(d)} · <strong className="tabular-nums">{d.newMembers}</strong>
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
      <div aria-hidden className="mt-1.5 flex gap-1 sm:gap-2">
        {data.map((d) => (
          <span key={`${d.year}-${d.month}`} className="min-w-0 flex-1 text-center text-[10px] text-muted">
            <span className="sm:hidden">{MONTHS[d.month - 1].slice(0, 1)}</span>
            <span className="hidden sm:inline">{MONTHS[d.month - 1].slice(0, 3)}</span>
          </span>
        ))}
      </div>
    </figure>
  );
}

function RankBreakdown({ data }: { data: Overview["byRank"] }) {
  const max = Math.max(1, ...data.map((r) => r.count));
  return (
    <ul className="space-y-3">
      {data.map((r) => (
        <li key={r.name} className="grid grid-cols-[minmax(0,8.5rem)_1fr_2.5rem] items-center gap-3">
          <span className="truncate text-[13px] text-foreground" title={r.name}>
            {r.name}
          </span>
          <span className="h-2 overflow-hidden rounded-full bg-default" aria-hidden>
            <span
              className="block h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${(r.count / max) * 100}%` }}
            />
          </span>
          <span className="text-right text-[13px] font-semibold tabular-nums text-foreground">
            <span className="sr-only">{r.name}: </span>
            {r.count.toLocaleString()}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ChartsSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Skeleton className="h-72 rounded-xl lg:col-span-3" />
      <Skeleton className="h-72 rounded-xl lg:col-span-2" />
    </div>
  );
}

/**
 * Membership section of the admin dashboard: headline totals, items waiting
 * for review, new members per month and active members per rank.
 */
export function MembershipOverview() {
  const { data, isLoading, isError, refetch, isRefetching } = useMembershipOverview();

  if (isError) {
    return (
      <Panel title="Membership" bodyClassName="p-0">
        <EmptyState
          tone="danger"
          title="We couldn't load membership numbers"
          description="Check your connection and try again."
          action={
            <Button type="button" variant="outline" onClick={() => refetch()} loading={isRefetching}>
              <LuRefreshCw size={15} aria-hidden />
              Try again
            </Button>
          }
        />
      </Panel>
    );
  }

  const yearTotal = data?.growth.reduce((sum, d) => sum + d.newMembers, 0) ?? 0;
  const thisMonth = data?.growth.at(-1)?.newMembers ?? 0;
  const hasRanks = (data?.byRank.length ?? 0) > 0;

  return (
    <section aria-labelledby="membership-heading" className="min-w-0 space-y-4">
      <h2 id="membership-heading" className="text-[15px] font-semibold tracking-tight text-foreground">
        Membership
      </h2>

      <div role="group" aria-label="Membership numbers" className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
        <StatCard label="Active members" value={data?.activeMembers.toLocaleString() ?? "—"} icon={LuUsers} to="/admin/members" loading={isLoading} />
        <StatCard
          label="Awaiting approval"
          value={data?.pendingApprovals.toLocaleString() ?? "—"}
          description="New members to review"
          icon={LuClipboardCheck}
          tone={data && data.pendingApprovals > 0 ? "warning" : "default"}
          to="/admin/recruitment"
          loading={isLoading}
        />
        <StatCard label="Active chapters" value={data?.activeChapters.toLocaleString() ?? "—"} icon={LuNetwork} to="/admin/chapter?tab=chapters" loading={isLoading} />
        <StatCard
          label="Chapter requests"
          value={data?.pendingChapterRequests.toLocaleString() ?? "—"}
          description="Waiting for a decision"
          icon={LuSend}
          tone={data && data.pendingChapterRequests > 0 ? "gold" : "default"}
          to="/admin/chapter?tab=requests"
          loading={isLoading}
        />
      </div>

      {isLoading || !data ? (
        <ChartsSkeleton />
      ) : (
        <div className="grid min-w-0 gap-6 lg:grid-cols-5">
          <Panel
            className="lg:col-span-3"
            title="New members"
            description="Approved per month, last 12 months"
            action={
              <div className="pt-1 text-right">
                <p className="text-lg font-semibold leading-none tabular-nums text-foreground">{yearTotal.toLocaleString()}</p>
                <p className="mt-1 text-[11px] text-muted">{thisMonth.toLocaleString()} this month</p>
              </div>
            }
          >
            {yearTotal === 0 ? (
              <EmptyState icon={LuTrendingUp} title="No new members yet" description="Approved members will be charted here month by month." />
            ) : (
              <GrowthChart data={data.growth} />
            )}
          </Panel>

          <Panel className="lg:col-span-2" title="Members by rank" description="Active members only">
            {hasRanks ? (
              <RankBreakdown data={data.byRank} />
            ) : (
              <EmptyState icon={LuAward} title="No ranks set up" description="Add ranks to see how members are spread across them." />
            )}
          </Panel>
        </div>
      )}
    </section>
  );
}
