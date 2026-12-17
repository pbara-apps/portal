import { useState, type ReactNode } from "react";
import {
  LuArrowRight,
  LuCalendarDays,
  LuClipboardList,
  LuFileText,
  LuMapPin,
  LuMedal,
  LuTrash2,
  LuUpload,
  LuUserPlus,
  LuWallet,
} from "react-icons/lu";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { AwardsBoard } from "@/features/admin/components/ranking/AwardsBoard";
import { ResultPill } from "@/features/admin/components/ranking/ResultPill";
import { FormDrawer } from "@/components/shared/FormDrawer";
import { errorToast, successToast } from "@/components/shared/toast-notification";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useRetained } from "@/hooks/useRetained";
import { exportRankingPdf } from "@/lib/export/ranking";
import { cn } from "@/lib/utils";
import type { PaymentAccount } from "@/types/admin";
import { naira } from "@/types/finance";
import {
  RANKING_PAYMENT_CLASSES,
  RANKING_PAYMENT_LABELS,
  RANKING_STAGE_LABELS,
  type RankingPayment,
  type RankingPaymentStatus,
  type RankingRegistration,
} from "@/types/ranking";
import { usePortalRanking, useResubmitRankingPayment, useWithdrawCandidate } from "../api/ranking";
import { ChapterSwitcher } from "../components/ChapterSwitcher";
import { MemberAvatar } from "../components/MemberAvatar";
import { RankingPaymentFields } from "../components/RankingPaymentFields";
import { RegisterCandidatesDrawer } from "../components/RegisterCandidatesDrawer";
import { formatDate } from "../lib/member-utils";
import { primaryMemberNumber } from "../lib/ran-number";
import { emptyPaymentDraft, toPaymentProof } from "../lib/ranking-payment";
import { useActiveChapterId, useChapterSession } from "../store/useChapterSession";

/**
 * Ranking — the yearly ranking examination from the chapter's side:
 * register ambassadors while registration is open (paying for exactly
 * those registered, with the proof), follow each payment's check, print
 * the candidate list, and see each boy's result once it's published.
 */
export default function RankingPage() {
  const chapterId = useActiveChapterId();
  const chapters = useChapterSession((s) => s.profile?.chapters ?? []);
  const { data, isLoading, isError, refetch } = usePortalRanking(chapterId);
  const withdraw = useWithdrawCandidate();
  const [registering, setRegistering] = useState(false);
  const [removing, setRemoving] = useState<RankingRegistration | null>(null);
  const [resubmitting, setResubmitting] = useState<RankingPayment | null>(null);

  const session = data?.session ?? null;
  const registrations = data?.registrations ?? [];
  const payments = data?.payments ?? [];
  const paymentsOpen =
    session?.stage === "registration_open" || session?.stage === "registration_closed" || session?.stage === "results_entry";
  const published = session?.stage === "published" || session?.stage === "archived";
  const passedCount = registrations.filter((r) => r.result === "passed").length;
  const canRegister = data?.canRegister === true;
  const showChapter = !chapterId && chapters.length > 1;
  const chapterName = chapterId ? chapters.find((c) => c.id === chapterId)?.name : undefined;

  const handleRemove = async () => {
    if (!removing) return;
    try {
      await withdraw.mutateAsync(removing.id);
      successToast(`${removing.member.fullName} removed.`);
      setRemoving(null);
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to remove.", "Not removed");
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary lg:text-3xl">Ranking</h1>
          <p className="mt-1 text-sm text-text-muted">Register your ambassadors for the yearly ranking examination.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <ChapterSwitcher />
          {session && registrations.length > 0 ? (
            <Button
              variant="outline"
              onClick={() => exportRankingPdf(session, registrations, undefined, chapterName ?? "candidates")}
            >
              <LuFileText size={16} /> Candidate list
            </Button>
          ) : null}
          {canRegister ? (
            <Button type="button" onClick={() => setRegistering(true)} className="bg-primary text-white">
              <LuUserPlus size={16} /> Register ambassadors
            </Button>
          ) : null}
        </div>
      </header>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-text-dark/5 bg-surface py-16 text-center">
          <p className="text-sm text-text-muted">We couldn't load the ranking examination.</p>
          <Button size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : !session ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-text-dark/5 bg-surface px-6 py-16 text-center">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <LuMedal size={20} />
          </span>
          <p className="text-base font-semibold text-primary">No ranking examination yet</p>
          <p className="max-w-sm text-sm text-text-muted">
            You'll get a notification when registration opens. Meanwhile, keep each ambassador's rank up to date on
            Members.
          </p>
        </div>
      ) : (
        <>
          <section className="relative overflow-hidden rounded-2xl bg-primary p-5 text-white sm:p-6">
            <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full border border-gold/20" />
            <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 space-y-3">
                <span
                  className={cn(
                    "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                    canRegister ? "bg-emerald-400/20 text-emerald-100" : "bg-white/10 text-white/80",
                  )}
                >
                  {session.stage === "registration_open" && !canRegister
                    ? "Registration deadline passed"
                    : RANKING_STAGE_LABELS[session.stage]}
                </span>
                <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{session.title}</h2>
                <dl className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/75">
                  <Fact icon={LuClipboardList} label="Register by">
                    {formatDate(session.registrationDeadline)}
                  </Fact>
                  <Fact icon={LuCalendarDays} label="Exam">
                    {session.examDate ? formatDate(session.examDate) : "Date to be announced"}
                  </Fact>
                  {session.venue ? (
                    <Fact icon={LuMapPin} label="Venue">
                      {session.venue}
                    </Fact>
                  ) : null}
                  <Fact icon={LuWallet} label="Fee">
                    {session.fee > 0 ? `${naira(session.fee)} per candidate` : "Free"}
                  </Fact>
                </dl>
                {session.instructions ? (
                  <p className="max-w-2xl whitespace-pre-line text-sm leading-relaxed text-white/85">{session.instructions}</p>
                ) : null}
              </div>
              <div className="shrink-0 rounded-xl bg-white/[0.08] px-5 py-4 text-center ring-1 ring-white/10">
                {published && registrations.length > 0 ? (
                  <>
                    <p className="text-3xl font-bold tabular-nums">
                      {passedCount}
                      <span className="text-lg font-medium text-white/50">/{registrations.length}</span>
                    </p>
                    <p className="text-xs text-white/60">passed</p>
                  </>
                ) : (
                  <>
                    <p className="text-3xl font-bold tabular-nums">{registrations.length}</p>
                    <p className="text-xs text-white/60">candidate{registrations.length === 1 ? "" : "s"} registered</p>
                  </>
                )}
              </div>
            </div>
          </section>

          {(data?.awards.length ?? 0) > 0 ? (
            <section aria-labelledby="ranking-awards" className="space-y-3">
              <div>
                <h3 id="ranking-awards" className="text-sm font-semibold text-primary">
                  Best candidates
                </h3>
                <p className="text-xs text-text-muted">The top score in each category across every chapter.</p>
              </div>
              <AwardsBoard awards={data?.awards ?? []} />
            </section>
          ) : null}

          {payments.length > 0 ? (
            <section aria-labelledby="ranking-payments" className="space-y-3">
              <h3 id="ranking-payments" className="text-sm font-semibold text-primary">
                Payments
              </h3>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {payments.map((p) => (
                  <li
                    key={p.id}
                    className={cn(
                      "flex flex-col gap-3 rounded-2xl border bg-surface p-4",
                      p.status === "rejected" ? "border-danger/25" : "border-text-dark/5",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-lg font-semibold tabular-nums text-text-dark">{naira(p.amount)}</p>
                        <p className="text-xs text-text-muted">
                          {p.candidates} candidate{p.candidates === 1 ? "" : "s"} · paid {formatDate(p.paidOn)}
                          {showChapter ? ` · ${p.chapter.name}` : ""}
                        </p>
                      </div>
                      <PaymentPill status={p.status} />
                    </div>
                    {p.status === "rejected" && p.reviewNote ? (
                      <p className="rounded-lg bg-danger/5 px-3 py-2 text-xs text-danger">{p.reviewNote}</p>
                    ) : null}
                    {p.receiptNumber ? (
                      <p className="font-mono text-xs text-emerald-700">Receipt {p.receiptNumber}</p>
                    ) : null}
                    <div className="mt-auto flex items-center justify-between gap-3 text-xs">
                      <a href={p.proofUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline">
                        <LuFileText size={13} /> Proof
                      </a>
                      {p.status === "rejected" && paymentsOpen ? (
                        <Button type="button" size="sm" variant="outline" onClick={() => setResubmitting(p)}>
                          <LuUpload size={14} /> Send new proof
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="rounded-2xl border border-text-dark/5 bg-surface">
            <div className="flex items-center justify-between gap-3 border-b border-text-dark/5 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-primary">{published ? "Results" : "Candidates"}</h3>
              {canRegister ? (
                <p className="text-xs text-text-muted">You can remove a candidate until {formatDate(session.registrationDeadline)}.</p>
              ) : published ? (
                <p className="text-xs text-text-muted">
                  Pass mark {session.passMark}. Those who passed have been moved up on Members.
                </p>
              ) : session.stage === "results_entry" ? (
                <p className="text-xs text-text-muted">Results are being recorded. You'll be notified when they're out.</p>
              ) : null}
            </div>
            {registrations.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                <p className="text-sm text-text-muted">
                  {canRegister ? "No ambassadors registered yet." : "You didn't register any ambassadors for this examination."}
                </p>
                {canRegister ? (
                  <Button type="button" size="sm" onClick={() => setRegistering(true)} className="bg-primary text-white">
                    <LuUserPlus size={15} /> Register ambassadors
                  </Button>
                ) : null}
              </div>
            ) : (
              <ul>
                {registrations.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-col gap-2 border-b border-text-dark/5 px-5 py-3 last:border-0 sm:flex-row sm:items-center sm:gap-4"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <MemberAvatar photo={r.member.photo} name={r.member.fullName} size={36} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-text-dark">{r.member.fullName}</p>
                        <p className="truncate text-xs text-text-muted">
                          {[primaryMemberNumber(r.member, ""), showChapter ? r.chapter.name : null].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-sm sm:w-56">
                      <span className="text-text-muted">{r.fromRank.name}</span>
                      <LuArrowRight size={13} aria-label="sits for" className="text-text-muted" />
                      <span className="font-semibold text-primary">{r.examRank.name}</span>
                    </span>
                    <span className="font-mono text-xs tabular-nums text-text-dark sm:w-32">{r.candidateNumber}</span>
                    {published && r.result ? (
                      <span className="flex items-center gap-2 sm:w-40">
                        <ResultPill result={r.result} />
                        {r.score != null ? <span className="text-xs tabular-nums text-text-muted">{r.score}/100</span> : null}
                        {r.promoted ? <span className="text-[11px] font-medium text-emerald-700">Promoted</span> : null}
                      </span>
                    ) : r.payment ? (
                      <span className="sm:w-32">
                        <PaymentPill status={r.payment.status} />
                      </span>
                    ) : null}
                    {canRegister && r.payment?.status !== "verified" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="self-start text-danger sm:self-auto"
                        onClick={() => setRemoving(r)}
                        aria-label={`Remove ${r.member.fullName}`}
                      >
                        <LuTrash2 size={15} />
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {session ? (
        <RegisterCandidatesDrawer
          open={registering}
          fee={session.fee}
          account={data?.paymentAccount ?? null}
          sessionTitle={session.title}
          onClose={() => setRegistering(false)}
        />
      ) : null}

      <ConfirmDialog
        isOpen={!!removing}
        title="Remove candidate?"
        message={`${removing?.member.fullName ?? "This ambassador"} won't sit the examination. You can register him again before the deadline.${
          removing?.payment && session ? ` His ${naira(session.fee)} comes off the payment he was registered with. Settle any money already sent with the association.` : ""
        }`}
        confirmLabel="Remove"
        loading={withdraw.isPending}
        onClose={() => setRemoving(null)}
        onConfirm={handleRemove}
      />

      <ResubmitPaymentDrawer
        payment={resubmitting}
        account={data?.paymentAccount ?? null}
        onClose={() => setResubmitting(null)}
      />
    </div>
  );
}

function PaymentPill({ status }: { status: RankingPaymentStatus }) {
  return (
    <span className={cn("inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", RANKING_PAYMENT_CLASSES[status])}>
      {RANKING_PAYMENT_LABELS[status]}
    </span>
  );
}

/** After the association rejects a payment, the chapter sends a new proof for the same candidates. */
function ResubmitPaymentDrawer({
  payment,
  account,
  onClose,
}: {
  payment: RankingPayment | null;
  account: PaymentAccount | null;
  onClose: () => void;
}) {
  const shown = useRetained(payment);
  const resubmit = useResubmitRankingPayment();
  const [draft, setDraft] = useState(emptyPaymentDraft);
  const [showErrors, setShowErrors] = useState(false);

  const close = () => {
    setDraft(emptyPaymentDraft());
    setShowErrors(false);
    onClose();
  };

  if (!shown) return null;

  const submit = async () => {
    const proof = toPaymentProof(draft);
    if (!proof) {
      setShowErrors(true);
      return;
    }
    try {
      await resubmit.mutateAsync({ id: shown.id, ...proof });
      successToast("New proof sent. The association will check it.", "Sent");
      close();
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to send.", "Not sent");
    }
  };

  return (
    <FormDrawer
      open={payment !== null}
      title="Send a new proof"
      description={`${naira(shown.amount)} for ${shown.candidates} candidate${shown.candidates === 1 ? "" : "s"}.`}
      onSubmit={submit}
      onCancel={close}
      submitting={resubmit.isPending}
      submitLabel="Send for checking"
    >
      {shown.reviewNote ? (
        <p className="rounded-lg bg-danger/5 px-3 py-2.5 text-sm text-danger">
          <span className="font-semibold">Why it was rejected:</span> {shown.reviewNote}
        </p>
      ) : null}
      <RankingPaymentFields amount={shown.amount} account={account} value={draft} onChange={setDraft} showErrors={showErrors} />
    </FormDrawer>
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
