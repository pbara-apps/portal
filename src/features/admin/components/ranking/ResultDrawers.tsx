import { useRef, useState } from "react";
import { LuCircleAlert, LuCircleCheck, LuFileSpreadsheet, LuUpload } from "react-icons/lu";
import { FormDrawer } from "@/components/shared/FormDrawer";
import { errorToast, successToast } from "@/components/shared/toast-notification";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useRetained } from "@/hooks/useRetained";
import { useRecordResult, useRecordResults } from "@/lib/api/ranking";
import { type ParsedResultsFile, parseResultsFile } from "@/lib/export/ranking-results";
import { candidateResult, type RankingRegistration, type RankingSession } from "@/types/ranking";
import { ResultPill } from "./ResultPill";

/** Records or corrects one candidate's attendance and score. */
export function ResultDrawer({
  registration,
  passMark,
  onClose,
}: {
  registration: RankingRegistration | null;
  passMark: number | null;
  onClose: () => void;
}) {
  const shown = useRetained(registration);
  return shown ? (
    <ResultForm
      key={shown.id}
      open={registration !== null}
      registration={shown}
      passMark={passMark}
      onClose={onClose}
    />
  ) : null;
}

function ResultForm({
  open,
  registration,
  passMark,
  onClose,
}: {
  open: boolean;
  registration: RankingRegistration;
  passMark: number | null;
  onClose: () => void;
}) {
  const save = useRecordResult();
  const [attended, setAttended] = useState(registration.attended !== false);
  const [score, setScore] = useState(registration.score != null ? String(registration.score) : "");
  const [showErrors, setShowErrors] = useState(false);

  const value = Number(score);
  const scoreError = !attended
    ? undefined
    : score.trim() === ""
      ? "Enter his score, or switch off Attended"
      : !Number.isFinite(value) || value < 0 || value > 100
        ? "Scores are out of 100"
        : undefined;
  const preview = candidateResult(
    { attended, score: scoreError ? null : value, result: null },
    passMark,
  );

  const submit = async () => {
    setShowErrors(true);
    if (scoreError) return;
    try {
      await save.mutateAsync({ registrationId: registration.id, attended, score: attended ? value : null });
      successToast(`Result saved for ${registration.member.fullName}.`);
      onClose();
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to save.", "Not saved");
    }
  };

  return (
    <FormDrawer
      open={open}
      title={registration.member.fullName}
      description={`${registration.candidateNumber} · sitting for ${registration.examRank.name} · ${registration.chapter.name}`}
      onSubmit={submit}
      onCancel={onClose}
      submitting={save.isPending}
      submitLabel="Save result"
    >
      <label className="flex items-center justify-between gap-4 rounded-xl border border-border px-4 py-3">
        <span>
          <span className="block text-sm font-medium text-foreground">Attended</span>
          <span className="block text-xs text-muted">Switch off if he didn't sit the exam.</span>
        </span>
        <Switch checked={attended} onCheckedChange={setAttended} aria-label="Attended the exam" />
      </label>
      {attended ? (
        <Input
          label="Total score (out of 100)"
          type="number"
          inputMode="decimal"
          min={0}
          max={100}
          step="0.5"
          autoFocus
          value={score}
          error={showErrors ? scoreError : undefined}
          onChange={(e) => setScore(e.target.value)}
        />
      ) : null}
      <div className="flex items-center justify-between rounded-xl bg-surface-secondary px-4 py-3 text-sm">
        <span className="text-muted">{passMark == null ? "Set the pass mark to see the result" : `Pass mark ${passMark}`}</span>
        {preview ? <ResultPill result={preview} provisional /> : <span className="text-muted">—</span>}
      </div>
    </FormDrawer>
  );
}

/**
 * Upload a filled-in results template. The file is checked first: rows
 * with problems are listed with their row number, and only the good rows
 * are saved. Fix the file and upload again for the rest.
 */
export function UploadResultsDrawer({
  open,
  session,
  registrations,
  onClose,
}: {
  open: boolean;
  session: RankingSession;
  registrations: RankingRegistration[];
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const save = useRecordResults();
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedResultsFile | null>(null);
  const [reading, setReading] = useState(false);

  const close = () => {
    setFileName(null);
    setParsed(null);
    onClose();
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    setReading(true);
    try {
      setParsed(await parseResultsFile(file, new Set(registrations.map((r) => r.candidateNumber))));
      setFileName(file.name);
    } catch (err) {
      setParsed(null);
      setFileName(null);
      errorToast((err as Error)?.message ?? "We couldn't read that file.", "Upload");
    } finally {
      setReading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const submit = async () => {
    if (!parsed || parsed.rows.length === 0) return;
    try {
      const result = await save.mutateAsync({ sessionId: session.id, rows: parsed.rows });
      successToast(
        `Results saved for ${result.updated} candidate${result.updated === 1 ? "" : "s"}.${
          parsed.issues.length ? " Fix the rows with problems and upload them again." : ""
        }`,
      );
      close();
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to save results.", "Not saved");
    }
  };

  const absent = parsed?.rows.filter((r) => !r.attended).length ?? 0;

  return (
    <FormDrawer
      open={open}
      size="lg"
      title="Upload results"
      description={`${session.title}. Use the results template; rows are matched on the candidate number.`}
      onSubmit={submit}
      onCancel={close}
      submitting={save.isPending}
      submitDisabled={!parsed || parsed.rows.length === 0}
      submitLabel={parsed?.rows.length ? `Save ${parsed.rows.length} result${parsed.rows.length === 1 ? "" : "s"}` : "Save results"}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-surface-secondary/60 px-6 py-8 text-center transition-colors hover:border-primary/40 hover:bg-primary/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          {fileName ? <LuFileSpreadsheet size={18} aria-hidden /> : <LuUpload size={18} aria-hidden />}
        </span>
        <span className="text-sm font-medium text-foreground">
          {reading ? "Reading the file…" : fileName ?? "Choose the filled-in template"}
        </span>
        <span className="text-xs text-muted">{fileName ? "Choose another file" : "Excel (.xlsx) or CSV"}</span>
      </button>

      {parsed ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <Count label="Ready to save" value={parsed.rows.length} tone="success" />
            <Count label="Absent" value={absent} />
            <Count label="With problems" value={parsed.issues.length} tone={parsed.issues.length ? "danger" : undefined} />
          </div>
          {parsed.skipped > 0 ? (
            <p className="text-xs text-muted">
              {parsed.skipped} row{parsed.skipped === 1 ? " was" : "s were"} left empty and will keep what they had.
            </p>
          ) : null}
          {parsed.issues.length > 0 ? (
            <div className="rounded-xl border border-danger/20">
              <p className="flex items-center gap-2 border-b border-danger/10 bg-danger/5 px-4 py-2.5 text-sm font-medium text-danger">
                <LuCircleAlert size={15} aria-hidden />
                These rows won't be saved
              </p>
              <ul className="max-h-64 divide-y divide-border overflow-y-auto text-sm">
                {parsed.issues.map((issue) => (
                  <li key={`${issue.row}-${issue.candidateNumber}`} className="flex gap-3 px-4 py-2">
                    <span className="w-14 shrink-0 text-xs text-muted">Row {issue.row}</span>
                    <span className="w-28 shrink-0 font-mono text-xs">{issue.candidateNumber}</span>
                    <span className="text-xs text-foreground">{issue.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : parsed.rows.length > 0 ? (
            <p className="flex items-center gap-2 text-sm text-success">
              <LuCircleCheck size={15} aria-hidden />
              Every row checks out.
            </p>
          ) : null}
        </div>
      ) : null}
    </FormDrawer>
  );
}

function Count({ label, value, tone }: { label: string; value: number; tone?: "success" | "danger" }) {
  return (
    <div className="rounded-xl border border-border px-3 py-2.5">
      <p
        className={
          tone === "success" && value > 0
            ? "text-xl font-semibold tabular-nums text-success"
            : tone === "danger"
              ? "text-xl font-semibold tabular-nums text-danger"
              : "text-xl font-semibold tabular-nums text-foreground"
        }
      >
        {value}
      </p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}
