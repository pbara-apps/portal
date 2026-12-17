import { useMemo, useState } from "react";
import { LuArrowRight, LuSearch, LuTriangleAlert } from "react-icons/lu";
import { FormDrawer } from "@/components/shared/FormDrawer";
import { errorToast, successToast } from "@/components/shared/toast-notification";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import type { PaymentAccount } from "@/types/admin";
import { naira } from "@/types/finance";
import { type EligibleAmbassador, type RankLadderStep, useEligibleAmbassadors, useRegisterCandidates } from "../api/ranking";
import { preventEnterSubmit } from "../lib/form-keys";
import { primaryMemberNumber } from "../lib/ran-number";
import { emptyPaymentDraft, toPaymentProof } from "../lib/ranking-payment";
import { useWorkingChapter } from "../store/useChapterSession";
import { ChapterField } from "./ChapterField";
import { MemberAvatar } from "./MemberAvatar";
import { RankingPaymentFields } from "./RankingPaymentFields";

const nextOf = (ladder: RankLadderStep[], rankId?: string | null) => {
  const i = ladder.findIndex((r) => r.id === rankId);
  return i === -1 ? null : (ladder[i + 1] ?? null);
};

/**
 * Register a chapter's ambassadors for the open ranking examination.
 * Only active ambassadors already on the association's records appear.
 * Each boy sits for the rank after his last rank; when that rank is
 * missing or wrong, the chapter picks it here and his record is updated.
 *
 * The fee is paid for exactly the boys selected (selected × fee) and the
 * proof goes with the registration; the ranking officer then checks it.
 */
export function RegisterCandidatesDrawer({
  open,
  fee,
  account,
  sessionTitle,
  onClose,
}: {
  open: boolean;
  fee: number;
  account: PaymentAccount | null;
  sessionTitle: string;
  onClose: () => void;
}) {
  const working = useWorkingChapter();
  const [pickedChapterId, setPickedChapterId] = useState<string | null>(null);
  const chapterId = pickedChapterId ?? working.chapterId;
  const { data, isLoading, isError, refetch } = useEligibleAmbassadors(chapterId, open);
  const register = useRegisterCandidates();

  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  /** Last rank the chapter picked, by member id (only when it differs from the record). */
  const [picked, setPicked] = useState<Map<string, string>>(new Map());
  const [editing, setEditing] = useState<Set<string>>(new Set());
  const [showErrors, setShowErrors] = useState(false);
  const [payment, setPayment] = useState(emptyPaymentDraft);
  const total = fee * selected.size;

  const ladder = useMemo(() => data?.ladder ?? [], [data]);
  const members = useMemo(() => data?.members ?? [], [data]);
  // A boy at the top rank has nothing left to sit for, so it isn't offered as a "last rank".
  const lastRankOptions = ladder.slice(0, -1);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? members.filter((m) => [m.fullName, m.memberId, m.ranNumber].some((v) => (v ?? "").toLowerCase().includes(q)))
      : members;
  }, [members, search]);

  const lastRankOf = (m: EligibleAmbassador) => picked.get(m.id) ?? m.lastRank?.id ?? null;
  const missingRank = [...selected].filter((id) => {
    const m = members.find((x) => x.id === id);
    return m && !nextOf(ladder, lastRankOf(m));
  });
  const selectable = (m: EligibleAmbassador) => m.status === "eligible" || m.status === "needs_rank";

  const reset = () => {
    setSearch("");
    setSelected(new Set());
    setPicked(new Map());
    setEditing(new Set());
    setShowErrors(false);
    setPayment(emptyPaymentDraft());
    setPickedChapterId(null);
  };
  const close = () => {
    reset();
    onClose();
  };

  const toggle = (m: EligibleAmbassador) => {
    if (!selectable(m)) return;
    const next = new Set(selected);
    if (next.has(m.id)) next.delete(m.id);
    else {
      next.add(m.id);
      // No rank on record: open the picker straight away.
      if (m.status === "needs_rank") setEditing((e) => new Set(e).add(m.id));
    }
    setSelected(next);
  };

  const pickRank = (m: EligibleAmbassador, rankId: string) => {
    setPicked((prev) => {
      const next = new Map(prev);
      if (rankId === m.lastRank?.id) next.delete(m.id);
      else next.set(m.id, rankId);
      return next;
    });
    if (!selected.has(m.id)) setSelected((s) => new Set(s).add(m.id));
  };

  const submit = async () => {
    if (selected.size === 0) return errorToast("Tick the ambassadors you're registering.", "Nobody selected");
    if (missingRank.length > 0) {
      setShowErrors(true);
      return errorToast("Pick the last rank for each highlighted ambassador.", "Rank needed");
    }
    const proof = fee > 0 ? toPaymentProof(payment) : null;
    if (fee > 0 && !proof) {
      setShowErrors(true);
      return errorToast(`Pay ${naira(total)} and upload the proof of payment.`, "Payment needed");
    }
    try {
      const result = await register.mutateAsync({
        chapterId,
        entries: [...selected].map((id) => ({ memberId: id, lastRankId: picked.get(id) ?? null })),
        payment: proof,
      });
      successToast(
        `${result.registered} candidate${result.registered === 1 ? "" : "s"} registered.${
          fee > 0 ? " The association will confirm once the payment is checked." : ""
        }${picked.size ? " Corrected ranks were saved to their records." : ""}`,
      );
      close();
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to register.", "Not registered");
    }
  };

  const counts = {
    registered: members.filter((m) => m.status === "registered").length,
    available: members.filter(selectable).length,
  };

  return (
    <FormDrawer
      open={open}
      title="Register ambassadors"
      description={`${sessionTitle}. Each boy sits for the rank after his last rank.`}
      onSubmit={submit}
      onCancel={close}
      submitting={register.isPending}
      submitDisabled={selected.size === 0 || (fee > 0 && !account?.accountNumber)}
      submitLabel={selected.size ? `Register ${selected.size}` : "Register"}
      footerStart={
        fee > 0 ? (
          <p className="text-sm text-text-muted">
            {selected.size} × {naira(fee)} ={" "}
            <strong className="tabular-nums text-text-dark">{naira(total)}</strong>
          </p>
        ) : undefined
      }
    >
      <ChapterField
        chapterId={chapterId}
        onChange={(id) => {
          reset();
          setPickedChapterId(id);
        }}
      />

      <p className="flex gap-2 rounded-lg bg-gold/10 px-3 py-2.5 text-xs leading-relaxed text-[#7a5f0c]">
        <LuTriangleAlert size={15} aria-hidden className="mt-px shrink-0" />
        Check each boy's last rank before you register. If it's missing or wrong, choose "Change rank" and pick the
        right one. We'll update his record too.
      </p>

      {fee > 0 ? (
        <h3 className="text-sm font-semibold text-text-dark">1. Who is sitting the exam?</h3>
      ) : null}

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-6 text-center text-sm text-danger">
          We couldn't load your ambassadors.{" "}
          <button type="button" className="font-semibold underline" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : members.length === 0 ? (
        <p className="rounded-xl border border-text-dark/10 px-4 py-8 text-center text-sm text-text-muted">
          This chapter has no approved ambassadors yet. Only members already approved by the association can sit the
          exam.
        </p>
      ) : (
        <div className="space-y-2">
          <Input
            placeholder="Search by name, RAN or member ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={preventEnterSubmit}
            aria-label="Search ambassadors"
            startContent={<LuSearch size={16} />}
          />
          <p className="text-xs text-text-muted">
            {selected.size} selected · {counts.available} can register · {counts.registered} already registered
          </p>
          <ul className="max-h-[28rem] overflow-y-auto rounded-xl border border-text-dark/10">
            {visible.length === 0 ? (
              <li className="px-4 py-8 text-center text-sm text-text-muted">No ambassadors match your search.</li>
            ) : (
              visible.map((m) => {
                const can = selectable(m);
                const isSelected = selected.has(m.id);
                const lastId = lastRankOf(m);
                const lastName = ladder.find((r) => r.id === lastId)?.name;
                const exam = nextOf(ladder, lastId);
                const flagged = showErrors && isSelected && !exam;
                const showPicker = can && (editing.has(m.id) || m.status === "needs_rank");

                return (
                  <li
                    key={m.id}
                    className={cn(
                      "border-b border-text-dark/5 px-3 py-2.5 last:border-0",
                      isSelected && "bg-primary/[0.03]",
                      flagged && "bg-danger/5",
                      !can && "opacity-60",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox
                        className="mt-1.5"
                        checked={isSelected}
                        disabled={!can}
                        onCheckedChange={() => toggle(m)}
                        aria-label={`Select ${m.fullName}`}
                      />
                      <MemberAvatar photo={m.photo} name={m.fullName} size={34} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-text-dark">{m.fullName}</p>
                        <p className="truncate text-xs text-text-muted">{primaryMemberNumber(m, "")}</p>

                        {m.status === "registered" ? (
                          <p className="mt-1 text-xs font-medium text-emerald-700">Registered · {m.candidateNumber}</p>
                        ) : m.status === "top_rank" ? (
                          <p className="mt-1 text-xs text-text-muted">Already at the highest rank ({m.lastRank?.name})</p>
                        ) : (
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            {lastName ? (
                              <span className="inline-flex items-center gap-1.5">
                                <span className="text-text-muted">{lastName}</span>
                                <LuArrowRight size={12} aria-label="sits for" className="text-text-muted" />
                                <span className="font-semibold text-primary">{exam?.name}</span>
                              </span>
                            ) : (
                              <span className={cn("font-medium", flagged ? "text-danger" : "text-[#7a5f0c]")}>
                                Last rank not recorded. Pick it below
                              </span>
                            )}
                            {picked.has(m.id) ? (
                              <span className="rounded-full bg-gold/15 px-1.5 py-px text-[10.5px] font-semibold text-[#7a5f0c]">
                                Corrected
                              </span>
                            ) : null}
                            {!showPicker ? (
                              <button
                                type="button"
                                className="font-medium text-primary underline-offset-2 hover:underline"
                                onClick={() => setEditing((e) => new Set(e).add(m.id))}
                              >
                                Change rank
                              </button>
                            ) : null}
                          </div>
                        )}

                        {showPicker ? (
                          <div className="mt-2 max-w-xs">
                            <Select value={lastId ?? ""} onValueChange={(v) => pickRank(m, v)}>
                              <SelectTrigger aria-label={`${m.fullName}'s last rank`} className="h-9">
                                <SelectValue placeholder="His last rank" />
                              </SelectTrigger>
                              <SelectContent>
                                {lastRankOptions.map((r) => (
                                  <SelectItem key={r.id} value={r.id}>
                                    {r.name}
                                    {r.id === m.lastRank?.id ? " (on record)" : ""}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}

      {fee > 0 ? (
        <section className="space-y-3" aria-labelledby="ranking-pay">
          <div>
            <h3 id="ranking-pay" className="text-sm font-semibold text-text-dark">
              2. Pay and upload proof
            </h3>
            <p className="mt-0.5 text-xs text-text-muted">
              {naira(fee)} for each boy you register. Pay only for those selected above.
            </p>
          </div>
          {selected.size === 0 ? (
            <p className="rounded-xl bg-surface-secondary px-4 py-3 text-sm text-text-muted">
              Select the ambassadors first to see the amount to pay.
            </p>
          ) : (
            <RankingPaymentFields
              amount={total}
              account={account}
              value={payment}
              onChange={setPayment}
              showErrors={showErrors}
            />
          )}
        </section>
      ) : null}
    </FormDrawer>
  );
}
