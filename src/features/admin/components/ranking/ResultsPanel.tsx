import { useState } from "react";
import { LuDownload, LuLock, LuUpload } from "react-icons/lu";
import { errorToast, successToast } from "@/components/shared/toast-notification";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/features/chapter/lib/member-utils";
import { useUpdateRankingSession } from "@/lib/api/ranking";
import { downloadResultsTemplate } from "@/lib/export/ranking-results";
import { cn } from "@/lib/utils";
import type { RankingSessionDetail } from "@/types/ranking";

/**
 * Results at a glance, above the candidate list: how many are recorded,
 * the pass mark, and passed / failed / absent (provisional until
 * published). During results entry it holds the template and upload.
 */
export function ResultsPanel({
  detail,
  canManage,
  onUpload,
}: {
  detail: RankingSessionDetail;
  /** Ranking officers; others only see the numbers. */
  canManage: boolean;
  onUpload: () => void;
}) {
  const { session, summary, registrations } = detail;
  const results = summary.results;
  const published = session.stage === "published" || session.stage === "archived";
  const percent = results.total ? Math.round((results.recorded / results.total) * 100) : 0;
  const promoted = registrations.filter((r) => r.promoted).length;

  return (
    <section
      aria-labelledby="ranking-results"
      className="grid gap-5 rounded-2xl border border-border bg-surface p-5 shadow-[var(--surface-shadow)] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] lg:items-center"
    >
      <div className="min-w-0 space-y-2">
        <div className="flex items-center gap-2">
          <h2 id="ranking-results" className="text-sm font-semibold text-foreground">
            Results
          </h2>
          {published ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              <LuLock size={11} aria-hidden /> Published {session.publishedAt ? formatDate(session.publishedAt) : ""}
            </span>
          ) : (
            <span className="text-xs text-muted">Not published. Chapters can't see marks yet.</span>
          )}
        </div>
        {published ? (
          <p className="text-sm text-muted">
            {promoted} ambassador{promoted === 1 ? " was" : "s were"} moved up to their new rank. Marks are locked.
          </p>
        ) : (
          <>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-muted">Recorded</span>
              <span className="tabular-nums text-foreground">
                <strong>{results.recorded}</strong> of {results.total}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Results recorded"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="h-2 overflow-hidden rounded-full bg-surface-secondary"
            >
              <div
                className={cn("h-full rounded-full transition-[width] duration-500", percent === 100 ? "bg-success" : "bg-primary")}
                style={{ width: `${percent}%` }}
              />
            </div>
          </>
        )}
      </div>

      <dl className="grid grid-cols-4 gap-2 text-center">
        <Tally label="Pass mark" value={session.passMark ?? "—"} />
        <Tally label="Passed" value={results.passed} tone="text-success" />
        <Tally label="Failed" value={results.failed} tone="text-danger" />
        <Tally label="Absent" value={results.absent} />
      </dl>

      {published || !canManage ? null : (
        <div className="flex flex-wrap items-end gap-2 lg:flex-col lg:items-stretch">
          <PassMarkEditor key={session.passMark ?? "none"} sessionId={session.id} passMark={session.passMark} />
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => downloadResultsTemplate(session, registrations)}
              disabled={registrations.length === 0}
            >
              <LuDownload size={15} aria-hidden /> Template
            </Button>
            <Button type="button" className="flex-1" onClick={onUpload} disabled={registrations.length === 0}>
              <LuUpload size={15} aria-hidden /> Upload
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function Tally({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className="rounded-xl bg-surface-secondary px-2 py-2.5">
      <dd className={cn("text-lg font-semibold tabular-nums text-foreground", tone)}>{value}</dd>
      <dt className="text-[11px] text-muted">{label}</dt>
    </div>
  );
}

/** One field to set or change the pass mark; results above re-count straight away. */
function PassMarkEditor({ sessionId, passMark }: { sessionId: string; passMark: number | null }) {
  const update = useUpdateRankingSession();
  const [value, setValue] = useState(passMark != null ? String(passMark) : "");
  const num = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(num) && num >= 0 && num <= 100;
  const changed = valid && num !== passMark;

  const save = async () => {
    if (!changed) return;
    try {
      await update.mutateAsync({ id: sessionId, passMark: num });
      successToast(`Pass mark set to ${num}.`);
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to save.", "Not saved");
    }
  };

  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Input
        label="Pass mark (out of 100)"
        type="number"
        inputMode="decimal"
        min={0}
        max={100}
        className="w-full lg:w-44"
        value={value}
        error={value.trim() !== "" && !valid ? "0 to 100" : undefined}
        onChange={(e) => setValue(e.target.value)}
      />
      <Button type="submit" variant="outline" disabled={!changed} loading={update.isPending}>
        Set
      </Button>
    </form>
  );
}
