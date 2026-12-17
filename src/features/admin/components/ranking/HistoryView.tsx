import { Skeleton } from "@heroui/react";
import { useState } from "react";
import { LuCalendarRange, LuCircleCheck, LuTrendingUp, LuUserX, LuUsers } from "react-icons/lu";
import { EmptyState } from "@/components/shared/EmptyState";
import { Panel } from "@/components/shared/Panel";
import { StatCard } from "@/components/shared/StatCard";
import { Button } from "@/components/ui/button";
import { useRankingHistory } from "@/lib/api/ranking";
import { cn } from "@/lib/utils";
import type { RankingHistory } from "@/types/ranking";
import { PastRecordsPanel } from "./PastRecordsPanel";

const rate = (value: number | null) => (value == null ? "—" : `${value}%`);

/**
 * Every ranking examination together: portal sessions once published, and
 * past records uploaded for earlier years. Pass rates are among candidates
 * who sat (absent ones count in neither direction).
 */
export function HistoryView({ canManage }: { canManage: boolean }) {
  const { data, isLoading, isError, refetch } = useRankingHistory();

  return (
    <div className="space-y-6">
      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : isError || !data ? (
        <EmptyState
          tone="danger"
          title="We couldn't load the ranking history"
          action={
            <Button type="button" variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          }
        />
      ) : data.years.length === 0 ? (
        <EmptyState
          icon={LuTrendingUp}
          title="No results yet"
          description="Year-on-year results appear here once a session's results are published. Upload past records below to include earlier years."
        />
      ) : (
        <Overview history={data} />
      )}
      <PastRecordsPanel canManage={canManage} />
    </div>
  );
}

function Overview({ history }: { history: RankingHistory }) {
  const { totals, years, categories, chapters } = history;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Years on record" value={years.length} icon={LuCalendarRange} description={`${years[0].year}–${years[years.length - 1].year}`} />
        <StatCard label="Candidates" value={totals.candidates.toLocaleString()} icon={LuUsers} />
        <StatCard label="Pass rate" value={rate(totals.passRate)} icon={LuCircleCheck} tone="success" description={`${totals.passed.toLocaleString()} passed of those who sat`} />
        <StatCard label="Absent" value={totals.absent.toLocaleString()} icon={LuUserX} description="Registered but didn't sit" />
      </div>

      <Panel title="Pass rate by year" description="Among candidates who sat. Hover or focus a year for its numbers; the table below has them all.">
        <PassRateChart years={years} />
      </Panel>

      <Panel title="Year by year" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <caption className="sr-only">Ranking results by year</caption>
            <thead>
              <tr className="border-b border-separator text-left text-xs text-muted">
                <th scope="col" className="px-5 py-2.5 font-medium">Year</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Candidates</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Passed</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Failed</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Absent</th>
                <th scope="col" className="px-5 py-2.5 text-right font-medium">Pass rate</th>
              </tr>
            </thead>
            <tbody>
              {[...years].reverse().map((y) => (
                <tr key={y.year} className="border-b border-separator last:border-0">
                  <th scope="row" className="px-5 py-2.5 text-left font-medium text-foreground">
                    {y.year}
                    {y.source === "records" ? (
                      <span className="ml-2 rounded-full bg-surface-secondary px-2 py-0.5 text-[10.5px] font-medium text-muted">
                        Past records
                      </span>
                    ) : null}
                  </th>
                  <td className="px-3 py-2.5 text-right tabular-nums">{y.candidates.toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{y.passed.toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{y.failed.toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted">{y.absent.toLocaleString()}</td>
                  <td className="px-5 py-2.5 text-right font-medium tabular-nums text-foreground">{rate(y.passRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="By category" description="All years together.">
          <RateBars rows={categories.map((c) => ({ key: c.category, label: c.category, ...c }))} />
        </Panel>
        <Panel title="Leading chapters" description="Most candidates passed, all years together.">
          {chapters.length === 0 ? (
            <p className="text-sm text-muted">No chapter names on record yet.</p>
          ) : (
            <ol className="space-y-2.5">
              {chapters.map((c, i) => (
                <li key={c.name} className="flex items-center gap-3 text-sm">
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
                      i === 0 ? "bg-gold/20 text-[#8a6d12]" : "bg-surface-secondary text-muted",
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-foreground">{c.name}</span>
                  <span className="shrink-0 tabular-nums text-muted">
                    <strong className="font-semibold text-foreground">{c.passed}</strong> of {c.candidates} · {rate(c.passRate)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </>
  );
}

/** Pass rate per year: one series, so one colour and no legend. Each bar is focusable for its numbers. */
function PassRateChart({ years }: { years: RankingHistory["years"] }) {
  const [active, setActive] = useState<number | null>(null);
  return (
    <figure className="min-w-0">
      <div className="relative h-48 sm:h-56">
        {[100, 50].map((line) => (
          <div
            key={line}
            aria-hidden
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-separator"
            style={{ bottom: `${line}%` }}
          >
            <span className="absolute -top-2 right-0 bg-surface pl-1.5 text-[10px] tabular-nums text-muted">{line}%</span>
          </div>
        ))}
        <ol className="relative flex h-full items-end gap-1.5 border-b border-border pr-9 sm:gap-3" aria-label="Pass rate by year">
          {years.map((y, i) => {
            const isActive = active === i;
            return (
              <li key={y.year} className="relative flex h-full min-w-0 flex-1 items-end justify-center">
                <button
                  type="button"
                  aria-label={`${y.year}: ${rate(y.passRate)} pass rate, ${y.passed} of ${y.passed + y.failed} who sat`}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className="flex h-full w-full items-end justify-center rounded-t-md outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <span
                    className={cn(
                      "block w-full max-w-10 rounded-t-[4px] bg-primary transition-[opacity,height] duration-300 motion-reduce:transition-none",
                      y.source === "records" && "bg-primary/55",
                      active !== null && !isActive && "opacity-35",
                    )}
                    style={{ height: `${y.passRate ?? 0}%`, minHeight: y.passRate ? 3 : 0 }}
                  />
                </button>
                {isActive ? (
                  <span
                    role="presentation"
                    className={cn(
                      "pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-lg bg-primary px-2.5 py-1.5 text-[11px] text-white shadow-[var(--overlay-shadow)]",
                      i < 1 ? "left-0" : i > years.length - 2 ? "right-0" : "left-1/2 -translate-x-1/2",
                    )}
                  >
                    {y.year} · <strong className="tabular-nums">{rate(y.passRate)}</strong> · {y.passed}/{y.passed + y.failed} sat
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
      <div aria-hidden className="mt-1.5 flex gap-1.5 pr-9 sm:gap-3">
        {years.map((y) => (
          <span key={y.year} className="min-w-0 flex-1 text-center text-[10px] tabular-nums text-muted">
            {y.year}
          </span>
        ))}
      </div>
      {years.some((y) => y.source === "records") ? (
        <figcaption className="mt-3 flex items-center gap-2 text-xs text-muted">
          <span aria-hidden className="inline-block size-2.5 rounded-[3px] bg-primary/55" />
          Lighter bars come from uploaded past records.
        </figcaption>
      ) : null}
    </figure>
  );
}

function RateBars({ rows }: { rows: { key: string; label: string; candidates: number; passed: number; passRate: number | null }[] }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,8rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-foreground" title={r.label}>
            {r.label}
          </span>
          <span className="h-2 overflow-hidden rounded-full bg-default" aria-hidden>
            <span className="block h-full rounded-full bg-primary" style={{ width: `${r.passRate ?? 0}%` }} />
          </span>
          <span className="w-28 text-right tabular-nums text-muted">
            <strong className="font-semibold text-foreground">{rate(r.passRate)}</strong> · {r.passed} of {r.candidates}
          </span>
        </li>
      ))}
    </ul>
  );
}
