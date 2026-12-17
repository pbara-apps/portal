import { Skeleton } from "@heroui/react";
import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import {
  LuCalendarDays,
  LuCircleCheck,
  LuClipboardList,
  LuClipboardPen,
  LuHourglass,
  LuMegaphone,
  LuEye,
  LuLock,
  LuLockOpen,
  LuMapPin,
  LuMedal,
  LuPencil,
  LuPlus,
  LuTrash2,
  LuTrophy,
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
import { Switch } from "@/components/ui/switch";
import { AwardsBoard } from "@/features/admin/components/ranking/AwardsBoard";
import { HistoryView } from "@/features/admin/components/ranking/HistoryView";
import { CandidatesTable, RankingPaymentsTable } from "@/features/admin/components/ranking/RankingTables";
import { ResultDrawer, UploadResultsDrawer } from "@/features/admin/components/ranking/ResultDrawers";
import { ResultsPanel } from "@/features/admin/components/ranking/ResultsPanel";
import { SessionDrawer } from "@/features/admin/components/ranking/SessionDrawer";
import { formatDate } from "@/features/chapter/lib/member-utils";
import useCurrentUser from "@/hooks/useCurrentUser";
import {
  useDeleteRankingSession,
  usePublishResults,
  useRankingSession,
  useRankingSessions,
  useSetAwardsShared,
  useSetRankingStage,
} from "@/lib/api/ranking";
import { naira } from "@/types/finance";
import {
  isResultsStage,
  RANKING_STAGE_LABELS,
  type RankingRegistration,
  type RankingSession,
  type RankingSessionDetail,
  type RankingStage,
} from "@/types/ranking";
import { canManageRanking } from "@/types/user";

type Tab = "candidates" | "payments" | "awards" | "history";
const TABS: Tab[] = ["candidates", "payments", "awards", "history"];

const STAGE_TONE: Record<RankingStage, StatusTone> = {
  draft: "neutral",
  registration_open: "success",
  registration_closed: "warning",
  results_entry: "warning",
  published: "success",
  archived: "neutral",
};

type StageTarget = "registration_open" | "registration_closed" | "results_entry" | "publish";
type StageAction = { stage: StageTarget; label: string; confirm: string; message: string };

/** The main next step for a session, and a secondary one where it helps. */
function stageActions(s: RankingSession, detail?: RankingSessionDetail): { primary: StageAction | null; secondary: StageAction | null } {
  const reopen: StageAction = {
    stage: "registration_open",
    label: "Reopen registration",
    confirm: "Reopen registration",
    message: `Chapters can register and remove candidates again until ${formatDate(s.registrationDeadline)}.`,
  };
  if (s.stage === "draft") {
    return {
      primary: {
        stage: "registration_open",
        label: "Open registration",
        confirm: "Open registration",
        message: `Every chapter is notified and can register ambassadors until ${formatDate(s.registrationDeadline)}.${
          s.fee > 0 ? ` They pay ${naira(s.fee)} for each boy they register and attach the proof; finance verifies it.` : ""
        }`,
      },
      secondary: null,
    };
  }
  if (s.stage === "registration_open") {
    return {
      primary: {
        stage: "registration_closed",
        label: "Close registration",
        confirm: "Close registration",
        message: "Chapters can no longer add or remove candidates. You can reopen it later if needed.",
      },
      secondary: null,
    };
  }
  if (s.stage === "registration_closed") {
    return {
      primary: {
        stage: "results_entry",
        label: "Start results entry",
        confirm: "Start results entry",
        message:
          "The candidate list is fixed from here. Record each candidate's attendance and score by uploading the results template or one at a time. Chapters don't see marks until you publish.",
      },
      secondary: reopen,
    };
  }
  if (s.stage === "results_entry") {
    const r = detail?.summary.results;
    return {
      primary: {
        stage: "publish",
        label: "Publish results",
        confirm: "Publish results",
        message: r
          ? `With a pass mark of ${s.passMark}: ${r.passed} passed, ${r.failed} failed, ${r.absent} absent. Everyone who passed moves up to the rank he sat for, the marks lock and each chapter is told its results. This can't be undone.`
          : "",
      },
      secondary: {
        stage: "registration_closed",
        label: "Back to registration",
        confirm: "Go back to registration closed",
        message: "Results entry stops. Marks already recorded are kept, and you can reopen registration from there.",
      },
    };
  }
  return { primary: null, secondary: null };
}

/** Why results can't be published yet, if they can't. */
function publishBlocker(s: RankingSession, detail?: RankingSessionDetail) {
  const r = detail?.summary.results;
  if (!r) return "Results are still loading.";
  if (r.total === 0) return "There are no candidates in this session.";
  if (s.passMark == null) return "Set the pass mark first.";
  const missing = r.total - r.recorded;
  if (missing > 0) return `${missing} candidate${missing === 1 ? " has" : "s have"} no result yet. Filter by "Not recorded" to find them.`;
  return null;
}

/**
 * Ranking (ranking officers and super admins). One page per examination
 * year: its stage and details, candidates, and the fee payments chapters
 * send with their registrations (verified by finance). From results entry
 * on, a results panel sits above the candidates, whose list gains score
 * and result columns.
 */
export default function RankingPage() {
  // Who can open the page is set on Roles & access; only ranking officers change anything.
  const canManage = canManageRanking(useCurrentUser((s) => s.user));
  const { data: sessions = [], isLoading: loadingSessions, isError, refetch } = useRankingSessions();
  const [params, setParams] = useSearchParams();
  const requestedTab = TABS.find((t) => t === params.get("tab")) ?? "candidates";
  // Default to the session open for registration, else the newest.
  const sessionId =
    sessions.find((s) => s.id === params.get("session"))?.id ??
    sessions.find((s) => s.stage === "registration_open")?.id ??
    sessions[0]?.id ??
    null;
  const { data: detail, isLoading: loadingDetail } = useRankingSession(sessionId);
  const session = detail?.session ?? sessions.find((s) => s.id === sessionId) ?? null;
  const published = session?.stage === "published" || session?.stage === "archived";
  // Awards exist only for published sessions; elsewhere the tab falls back to the candidates.
  const tab: Tab = requestedTab === "awards" && !published ? "candidates" : requestedTab;

  const [drawer, setDrawer] = useState<"new" | "edit" | null>(null);
  const [confirm, setConfirm] = useState<StageAction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const setStage = useSetRankingStage();
  const publish = usePublishResults();
  const remove = useDeleteRankingSession();
  const [entering, setEntering] = useState<RankingRegistration | null>(null);
  const [uploading, setUploading] = useState(false);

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

  const askStage = (action: StageAction) => {
    const blocker = action.stage === "publish" && session ? publishBlocker(session, detail) : null;
    if (blocker) return errorToast(blocker, "Not ready to publish");
    setConfirm(action);
  };

  const runStage = async () => {
    if (!confirm || !session) return;
    try {
      if (confirm.stage === "publish") {
        const { summary: done } = await publish.mutateAsync(session.id);
        successToast(`Results published. ${done.passed} passed and ${done.promoted} moved up a rank. Chapters have been told.`);
      } else {
        await setStage.mutateAsync({ id: session.id, stage: confirm.stage });
        successToast(
          confirm.stage === "registration_open"
            ? "Registration is open. Chapters have been notified."
            : confirm.stage === "results_entry"
              ? "Results entry started."
              : "Registration is closed.",
        );
      }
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

  const { primary: action, secondary } = session ? stageActions(session, detail) : { primary: null, secondary: null };
  const summary = detail?.summary;
  const pendingCount = detail?.payments.filter((p) => p.status === "pending").length ?? 0;
  const editable = session && session.stage !== "published" && session.stage !== "archived";

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Ranking"
        description="Run the yearly ranking examination: open registration, follow each chapter's candidates and their payments."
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
            {canManage ? (
              <Button type="button" variant={sessions.length ? "outline" : "default"} onClick={() => setDrawer("new")}>
                <LuPlus size={16} aria-hidden />
                New session
              </Button>
            ) : null}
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
        <>
          <EmptyState
            icon={LuMedal}
            title="No ranking sessions yet"
            description={
              canManage
                ? "Create this year's session, set the fee and deadline, then open registration for chapters. Results of earlier exams can go under Past records below."
                : "The ranking officer hasn't created a session yet."
            }
            action={
              canManage ? (
                <Button type="button" onClick={() => setDrawer("new")}>
                  <LuPlus size={15} aria-hidden />
                  Create session
                </Button>
              ) : undefined
            }
          />
          <HistoryView canManage={canManage} />
        </>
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
              {canManage ? (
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
                  {secondary ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="border-white/25 bg-transparent text-white hover:bg-white/10"
                      onClick={() => askStage(secondary)}
                    >
                      {secondary.label}
                    </Button>
                  ) : null}
                  {action ? (
                    <Button type="button" className="bg-gold text-primary hover:bg-gold/90" onClick={() => askStage(action)}>
                      <StageIcon stage={action.stage} />
                      {action.label}
                    </Button>
                  ) : null}
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-white/10 px-3 py-1 text-xs text-white/75">
                  <LuEye size={13} aria-hidden /> View only · ranking officers make changes
                </span>
              )}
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
                  ? `${pendingCount} payment${pendingCount === 1 ? "" : "s"} with finance`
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

          {detail && isResultsStage(session.stage) && tab !== "history" ? (
            <ResultsPanel detail={detail} canManage={canManage} onUpload={() => setUploading(true)} />
          ) : null}

          <ViewTabs
            aria-label="Ranking views"
            tabs={[
              { id: "candidates" as Tab, label: "Candidates", count: summary?.candidates },
              { id: "payments" as Tab, label: "Payments", count: detail?.payments.length },
              ...(published ? [{ id: "awards" as Tab, label: "Awards", count: detail?.awards.length }] : []),
              { id: "history" as Tab, label: "All years" },
            ]}
            value={tab}
            onChange={(t) => setParam("tab", t === "candidates" ? null : t)}
          />
          {tab === "candidates" ? (
            <CandidatesTable
              key={session.id}
              detail={detail}
              isLoading={loadingDetail}
              canManage={canManage}
              onEnterResult={setEntering}
            />
          ) : tab === "payments" ? (
            <RankingPaymentsTable key={session.id} detail={detail} isLoading={loadingDetail} />
          ) : tab === "awards" && detail ? (
            <AwardsTab detail={detail} canManage={canManage} />
          ) : tab === "history" ? (
            <HistoryView canManage={canManage} />
          ) : null}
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
        loading={setStage.isPending || publish.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={runStage}
      />
      <ResultDrawer registration={entering} passMark={session?.passMark ?? null} onClose={() => setEntering(null)} />
      {session && detail ? (
        <UploadResultsDrawer
          open={uploading}
          session={session}
          registrations={detail.registrations}
          onClose={() => setUploading(false)}
        />
      ) : null}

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

/** The session's best candidates, and whether chapters can see them. */
function AwardsTab({ detail, canManage }: { detail: RankingSessionDetail; canManage: boolean }) {
  const share = useSetAwardsShared();
  const { session, awards } = detail;

  const toggle = async (shared: boolean) => {
    try {
      await share.mutateAsync({ id: session.id, shared });
      successToast(shared ? "Awards shared. Every chapter has been notified." : "Awards hidden from chapters.");
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to change.", "Not changed");
    }
  };

  if (awards.length === 0) {
    return <EmptyState icon={LuTrophy} title="No awards" description="Nobody passed with a recorded score in this session." />;
  }
  return (
    <div className="space-y-4">
      <label className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface px-4 py-3">
        <span>
          <span className="block text-sm font-medium text-foreground">Share with chapters</span>
          <span className="block text-xs text-muted">
            {session.awardsShared
              ? "Every chapter can see these on its Ranking page."
              : "Only you can see these until you share them. Chapters are notified when you do."}
          </span>
        </span>
        <Switch
          checked={session.awardsShared}
          onCheckedChange={toggle}
          disabled={share.isPending || !canManage}
          aria-label="Share awards with chapters"
        />
      </label>
      <AwardsBoard awards={awards} />
    </div>
  );
}

function StageIcon({ stage }: { stage: StageTarget }) {
  const Icon =
    stage === "registration_open"
      ? LuLockOpen
      : stage === "results_entry"
        ? LuClipboardPen
        : stage === "publish"
          ? LuMegaphone
          : LuLock;
  return <Icon size={15} aria-hidden />;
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
