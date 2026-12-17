import { Skeleton } from "@heroui/react";
import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import {
  LuCalendarDays,
  LuCircleCheck,
  LuClipboardList,
  LuHourglass,
  LuLock,
  LuLockOpen,
  LuMapPin,
  LuMedal,
  LuPencil,
  LuPlus,
  LuTrash2,
  LuUsers,
  LuWallet,
} from "react-icons/lu";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { StatusPill, type StatusTone } from "@/components/shared/StatusPill";
import { ViewTabs } from "@/components/shared/ViewTabs";
import { errorToast, successToast } from "@/components/shared/toast-notification";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CandidatesTable, RankingPaymentsTable } from "@/features/admin/components/ranking/RankingTables";
import { SessionDrawer } from "@/features/admin/components/ranking/SessionDrawer";
import { formatDate } from "@/features/chapter/lib/member-utils";
import useCurrentUser from "@/hooks/useCurrentUser";
import { useDeleteRankingSession, useRankingSession, useRankingSessions, useSetRankingStage } from "@/lib/api/ranking";
import { naira } from "@/types/finance";
import { RANKING_STAGE_LABELS, type RankingSession, type RankingStage } from "@/types/ranking";
import { canManageRanking } from "@/types/user";

type Tab = "candidates" | "payments";

const STAGE_TONE: Record<RankingStage, StatusTone> = {
  draft: "neutral",
  registration_open: "success",
  registration_closed: "warning",
  results_entry: "warning",
  published: "success",
  archived: "neutral",
};

type StageAction = { stage: "registration_open" | "registration_closed"; label: string; confirm: string; message: string };

/** The next registration step for a session, if there is one. */
function stageAction(s: RankingSession): StageAction | null {
  if (s.stage === "draft") {
    return {
      stage: "registration_open",
      label: "Open registration",
      confirm: "Open registration",
      message: `Every chapter is notified and can register ambassadors until ${formatDate(s.registrationDeadline)}.${
        s.fee > 0 ? ` They pay ${naira(s.fee)} for each boy they register and attach the proof; you confirm it under Payments.` : ""
      }`,
    };
  }
  if (s.stage === "registration_open") {
    return {
      stage: "registration_closed",
      label: "Close registration",
      confirm: "Close registration",
      message: "Chapters can no longer add or remove candidates. You can reopen it later if needed.",
    };
  }
  if (s.stage === "registration_closed") {
    return {
      stage: "registration_open",
      label: "Reopen registration",
      confirm: "Reopen registration",
      message: `Chapters can register and remove candidates again until ${formatDate(s.registrationDeadline)}.`,
    };
  }
  return null;
}

/**
 * Ranking (ranking officers and super admins). One page per examination
 * year: its stage and details, candidates, and the fee payments chapters
 * send with their registrations, confirmed here.
 * Results and awards will join as tabs here.
 */
export default function RankingPage() {
  const allowed = canManageRanking(useCurrentUser((s) => s.user));
  const { data: sessions = [], isLoading: loadingSessions, isError, refetch } = useRankingSessions(allowed);
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "payments" ? "payments" : "candidates";
  // Default to the session open for registration, else the newest.
  const sessionId =
    sessions.find((s) => s.id === params.get("session"))?.id ??
    sessions.find((s) => s.stage === "registration_open")?.id ??
    sessions[0]?.id ??
    null;
  const { data: detail, isLoading: loadingDetail } = useRankingSession(sessionId);
  const session = detail?.session ?? sessions.find((s) => s.id === sessionId) ?? null;

  const [drawer, setDrawer] = useState<"new" | "edit" | null>(null);
  const [confirm, setConfirm] = useState<StageAction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const setStage = useSetRankingStage();
  const remove = useDeleteRankingSession();

  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  if (!allowed) {
    return (
      <div className="min-w-0 space-y-6">
        <PageHeader title="Ranking" />
        <EmptyState
          icon={LuLock}
          title="Ranking officers only"
          description="Ask a super admin to give your account ranking access."
        />
      </div>
    );
  }

  const runStage = async () => {
    if (!confirm || !session) return;
    try {
      await setStage.mutateAsync({ id: session.id, stage: confirm.stage });
      successToast(confirm.stage === "registration_open" ? "Registration is open. Chapters have been notified." : "Registration is closed.");
      setConfirm(null);
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to change the stage.", "Not changed");
    }
  };

  const runDelete = async () => {
    if (!session) return;
    try {
      await remove.mutateAsync(session.id);
      successToast(`${session.title} deleted.`);
      setDeleting(false);
      setParam("session", null);
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to delete.", "Not deleted");
    }
  };

  const action = session ? stageAction(session) : null;
  const summary = detail?.summary;
  const pendingCount = detail?.payments.filter((p) => p.status === "pending").length ?? 0;
  const editable = session && session.stage !== "published" && session.stage !== "archived";

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Ranking"
        description="Run the yearly ranking examination: open registration, follow each chapter's candidates and confirm their payments."
        actions={
          <>
            {sessions.length > 1 ? (
              <Select value={sessionId ?? ""} onValueChange={(v) => setParam("session", v)}>
                <SelectTrigger aria-label="Examination year" className="sm:w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sessions.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            <Button type="button" variant={sessions.length ? "outline" : "default"} onClick={() => setDrawer("new")}>
              <LuPlus size={16} aria-hidden />
              New session
            </Button>
          </>
        }
      />

      {loadingSessions ? (
        <Skeleton className="h-56 w-full rounded-xl" />
      ) : isError ? (
        <EmptyState
          tone="danger"
          title="We couldn't load ranking sessions"
          action={
            <Button type="button" variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          }
        />
      ) : !session ? (
        <EmptyState
          icon={LuMedal}
          title="No ranking sessions yet"
          description="Create this year's session, set the fee and deadline, then open registration for chapters."
          action={
            <Button type="button" onClick={() => setDrawer("new")}>
              <LuPlus size={15} aria-hidden />
              Create session
            </Button>
          }
        />
      ) : (
        <>
          <section
            aria-labelledby="ranking-session-title"
            className="relative overflow-hidden rounded-2xl bg-primary p-5 text-white shadow-[var(--surface-shadow)] sm:p-7"
          >
            <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full border border-white/[0.07]" />
            <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-44 rounded-full border border-gold/20" />
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone={STAGE_TONE[session.stage]} label={RANKING_STAGE_LABELS[session.stage]} className="bg-white" />
                  <span className="text-xs font-medium uppercase tracking-[0.12em] text-white/50">{session.year}</span>
                </div>
                <h2 id="ranking-session-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  {session.title}
                </h2>
                <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/75">
                  <Fact icon={LuWallet} label="Fee">
                    {session.fee > 0 ? `${naira(session.fee)} per candidate` : "Free"}
                  </Fact>
                  <Fact icon={LuClipboardList} label="Registration closes">
                    {formatDate(session.registrationDeadline)}
                  </Fact>
                  <Fact icon={LuCalendarDays} label="Exam">
                    {session.examDate ? formatDate(session.examDate) : "Date not set"}
                  </Fact>
                  {session.venue ? (
                    <Fact icon={LuMapPin} label="Venue">
                      {session.venue}
                    </Fact>
                  ) : null}
                </dl>
              </div>
              <div className="flex flex-wrap gap-2">
                {session.stage === "draft" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-white hover:bg-white/10"
                    onClick={() => setDeleting(true)}
                    aria-label="Delete session"
                  >
                    <LuTrash2 size={15} aria-hidden />
                  </Button>
                ) : null}
                {editable ? (
                  <Button type="button" variant="outline" className="border-white/25 bg-transparent text-white hover:bg-white/10" onClick={() => setDrawer("edit")}>
                    <LuPencil size={15} aria-hidden />
                    Edit details
                  </Button>
                ) : null}
                {action ? (
                  <Button type="button" className="bg-gold text-primary hover:bg-gold/90" onClick={() => setConfirm(action)}>
                    {action.stage === "registration_open" ? <LuLockOpen size={15} aria-hidden /> : <LuLock size={15} aria-hidden />}
                    {action.label}
                  </Button>
                ) : null}
              </div>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Candidates" value={summary?.candidates.toLocaleString() ?? "—"} icon={LuUsers} loading={loadingDetail} />
            <StatCard label="Chapters registered" value={summary?.chapters.toLocaleString() ?? "—"} icon={LuClipboardList} loading={loadingDetail} />
            <StatCard
              label="Fees confirmed"
              value={summary ? naira(summary.fees.confirmed) : "—"}
              description={summary && session.fee > 0 ? `of ${naira(summary.fees.expected)} for all candidates` : "No fee"}
              icon={LuCircleCheck}
              tone="success"
              loading={loadingDetail}
            />
            <StatCard
              label="Awaiting check"
              value={summary ? naira(summary.fees.pending) : "—"}
              description={
                pendingCount > 0
                  ? `${pendingCount} payment${pendingCount === 1 ? "" : "s"} to confirm`
                  : summary && summary.fees.rejected > 0
                    ? `${naira(summary.fees.rejected)} rejected, waiting for new proof`
                    : "Nothing to check"
              }
              icon={LuHourglass}
              tone={pendingCount > 0 ? "warning" : "default"}
              loading={loadingDetail}
            />
          </div>

          {summary && summary.byRank.length > 0 ? (
            <ul aria-label="Candidates by exam rank" className="flex flex-wrap gap-2">
              {summary.byRank.map((r) => (
                <li
                  key={r.rank}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-sm"
                >
                  <span className="text-foreground">{r.rank}</span>
                  <span className="rounded-full bg-primary/[0.08] px-2 text-xs font-semibold tabular-nums text-primary">{r.count}</span>
                </li>
              ))}
            </ul>
          ) : null}

          <ViewTabs
            aria-label="Ranking views"
            tabs={[
              { id: "candidates" as Tab, label: "Candidates", count: summary?.candidates },
              { id: "payments" as Tab, label: pendingCount > 0 ? "Payments to confirm" : "Payments", count: pendingCount || detail?.payments.length },
            ]}
            value={tab}
            onChange={(t) => setParam("tab", t === "candidates" ? null : t)}
          />
          {tab === "candidates" ? (
            <CandidatesTable key={session.id} detail={detail} isLoading={loadingDetail} />
          ) : (
            <RankingPaymentsTable key={session.id} detail={detail} isLoading={loadingDetail} />
          )}
        </>
      )}

      <SessionDrawer
        open={drawer !== null}
        session={drawer === "edit" ? session : null}
        onClose={() => setDrawer(null)}
        onSaved={(saved) => drawer === "new" && setParam("session", saved.id)}
      />

      <ConfirmDialog
        isOpen={!!confirm}
        title={`${confirm?.confirm ?? ""}?`}
        message={confirm?.message ?? ""}
        confirmLabel={confirm?.confirm}
        tone="accent"
        loading={setStage.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={runStage}
      />
      <ConfirmDialog
        isOpen={deleting}
        title="Delete session?"
        message={`${session?.title ?? "This draft"} hasn't opened, so nothing else is affected.`}
        loading={remove.isPending}
        onClose={() => setDeleting(false)}
        onConfirm={runDelete}
      />
    </div>
  );
}

function Fact({ icon: Icon, label, children }: { icon: typeof LuWallet; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon size={14} aria-hidden className="text-gold" />
      <dt className="sr-only">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
