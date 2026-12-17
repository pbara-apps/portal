import { useState } from "react";
import { FormDrawer } from "@/components/shared/FormDrawer";
import { errorToast, successToast } from "@/components/shared/toast-notification";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCreateRankingSession, useUpdateRankingSession } from "@/lib/api/ranking";
import type { RankingSession } from "@/types/ranking";

type Errors = Partial<Record<"year" | "fee" | "registrationDeadline", string>>;

const dateInput = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

/**
 * Create or edit a ranking session. The fee and year lock once
 * registration has opened, because payments and candidate numbers use them.
 */
export function SessionDrawer({
  open,
  session,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** Edit this session; omit to create one. */
  session?: RankingSession | null;
  onClose: () => void;
  onSaved?: (session: RankingSession) => void;
}) {
  return open ? (
    <SessionForm key={session?.id ?? "new"} session={session ?? null} onClose={onClose} onSaved={onSaved} />
  ) : null;
}

function SessionForm({
  session,
  onClose,
  onSaved,
}: {
  session: RankingSession | null;
  onClose: () => void;
  onSaved?: (session: RankingSession) => void;
}) {
  const create = useCreateRankingSession();
  const update = useUpdateRankingSession();
  const locked = Boolean(session && session.stage !== "draft");

  const [year, setYear] = useState(String(session?.year ?? new Date().getFullYear()));
  const [title, setTitle] = useState(session?.title ?? "");
  const [fee, setFee] = useState(session ? String(session.fee) : "");
  const [deadline, setDeadline] = useState(dateInput(session?.registrationDeadline ?? null));
  const [examDate, setExamDate] = useState(dateInput(session?.examDate ?? null));
  const [venue, setVenue] = useState(session?.venue ?? "");
  const [instructions, setInstructions] = useState(session?.instructions ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const clear = (key: keyof Errors) => setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));

  const save = async () => {
    const found: Errors = {};
    const yearNum = Number(year);
    const feeNum = fee.trim() === "" ? NaN : Number(fee);
    if (!Number.isInteger(yearNum) || yearNum < 2000 || yearNum > 2200) found.year = "Enter the exam year, e.g. 2027.";
    if (!Number.isFinite(feeNum) || feeNum < 0) found.fee = "Enter the fee per candidate. Use 0 if it's free.";
    if (!deadline) found.registrationDeadline = "Choose the last day chapters can register.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const body = {
      year: yearNum,
      title: title.trim() || null,
      fee: feeNum,
      registrationDeadline: deadline,
      examDate: examDate || null,
      venue: venue.trim() || null,
      instructions: instructions.trim() || null,
    };
    try {
      const saved = session
        ? await update.mutateAsync({
            id: session.id,
            ...body,
            // Locked fields are left out so the API doesn't refuse the save.
            ...(locked ? { year: undefined, fee: undefined } : {}),
          })
        : await create.mutateAsync(body);
      successToast(session ? "Session updated." : `${saved.title} created as a draft.`);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to save.", "Not saved");
    }
  };

  return (
    <FormDrawer
      open
      title={session ? "Edit ranking session" : "New ranking session"}
      description={
        session
          ? session.title
          : "It starts as a draft. Chapters can't see it until you open registration."
      }
      onSubmit={save}
      onCancel={onClose}
      submitting={create.isPending || update.isPending}
      submitLabel={session ? "Save changes" : "Create session"}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Exam year"
          type="number"
          inputMode="numeric"
          value={year}
          error={errors.year}
          disabled={locked}
          onChange={(e) => {
            setYear(e.target.value);
            clear("year");
          }}
        />
        <Input
          label="Fee per candidate (₦)"
          type="number"
          inputMode="decimal"
          min={0}
          value={fee}
          error={errors.fee}
          disabled={locked}
          onChange={(e) => {
            setFee(e.target.value);
            clear("fee");
          }}
        />
      </div>
      {locked ? (
        <p className="-mt-2 text-xs text-muted">The year and fee are fixed once registration has opened.</p>
      ) : (
        <p className="-mt-2 text-xs text-muted">
          The fee is per candidate. Chapters pay only for the boys they register and attach the proof when registering.
        </p>
      )}
      <Input
        label="Title (optional)"
        placeholder={`${year || "2027"} Ranking Examination`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Registration deadline"
          type="date"
          value={deadline}
          error={errors.registrationDeadline}
          onChange={(e) => {
            setDeadline(e.target.value);
            clear("registrationDeadline");
          }}
        />
        <Input label="Exam date (optional)" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
      </div>
      <Input label="Venue (optional)" value={venue} onChange={(e) => setVenue(e.target.value)} />
      <Textarea
        label="Notes for chapters (optional)"
        rows={4}
        placeholder="What candidates should bring, arrival time, dress code…"
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
      />
    </FormDrawer>
  );
}
