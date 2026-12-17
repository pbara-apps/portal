import { useMemo, useRef, useState } from "react";
import { LuArchive, LuCircleAlert, LuDownload, LuFileSpreadsheet, LuTrash2, LuUpload } from "react-icons/lu";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { FormDrawer } from "@/components/shared/FormDrawer";
import { Panel } from "@/components/shared/Panel";
import { TableToolbar } from "@/components/shared/TableToolbar";
import { errorToast, successToast } from "@/components/shared/toast-notification";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useClientTable } from "@/hooks/useClientTable";
import { useGetRanks } from "@/lib/api/rank";
import { type PastRecordInput, useDeletePastRecordsYear, usePastRecords, useUploadPastRecords } from "@/lib/api/ranking";
import { downloadRecordsTemplate, parseRecordsFile, type RecordIssue } from "@/lib/export/ranking-records";
import type { RankingRecord } from "@/types/ranking";
import { ResultPill } from "./ResultPill";

const ALL = "all";

const COLUMNS: DataTableColumn<RankingRecord>[] = [
  { id: "year", header: "Year", sortable: true, className: "w-20", cell: (r) => <span className="tabular-nums">{r.year}</span> },
  {
    id: "name",
    header: "Name",
    sortable: true,
    isRowHeader: true,
    cell: (r) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{r.fullName}</p>
        {r.candidateNumber ? <p className="truncate font-mono text-xs text-muted">{r.candidateNumber}</p> : null}
      </div>
    ),
  },
  {
    id: "chapter",
    header: "Chapter",
    hideBelow: "md",
    cell: (r) => (
      <div className="min-w-0 text-sm">
        <p className="truncate">{r.chapter ?? "—"}</p>
        {r.church ? <p className="truncate text-xs text-muted">{r.church}</p> : null}
      </div>
    ),
  },
  {
    id: "rank",
    header: "Rank sat for",
    sortable: true,
    cell: (r) => (
      <div className="text-sm">
        <p>{r.rank}</p>
        {r.category ? <p className="text-xs text-muted">{r.category}</p> : null}
      </div>
    ),
  },
  {
    id: "score",
    header: "Score",
    sortable: true,
    align: "end",
    cell: (r) => <span className="tabular-nums">{r.score ?? "—"}</span>,
  },
  { id: "result", header: "Result", className: "w-28", cell: (r) => <ResultPill result={r.result} /> },
];

/**
 * Results of exams held before the portal, uploaded from old spreadsheets.
 * Reference only: they feed the history above and never change anyone's
 * rank. A year is uploaded whole and deleted whole.
 */
export function PastRecordsPanel({ canManage }: { canManage: boolean }) {
  const [year, setYear] = useState<string>(ALL);
  const { data, isLoading, isError, refetch } = usePastRecords(year === ALL ? undefined : Number(year));
  const { data: ranks = [] } = useGetRanks();
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const remove = useDeletePastRecordsYear();
  const years = data?.years ?? [];

  const table = useClientTable({
    rows: data?.records ?? [],
    searchText: (r) => `${r.fullName} ${r.candidateNumber ?? ""} ${r.chapter ?? ""} ${r.church ?? ""} ${r.rank}`,
    sortValue: (r, column) =>
      column === "year" ? r.year : column === "rank" ? r.rank : column === "score" ? (r.score ?? -1) : r.fullName,
    resetKey: year,
  });

  const handleDelete = async () => {
    if (deleting == null) return;
    try {
      await remove.mutateAsync(deleting);
      successToast(`Past records for ${deleting} deleted.`);
      if (year === String(deleting)) setYear(ALL);
      setDeleting(null);
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to delete.", "Not deleted");
    }
  };

  return (
    <Panel
      title="Past records"
      description="Results from exams before the portal, for reference. They count in the history but never change anyone's rank."
      action={
        canManage ? (
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => downloadRecordsTemplate(ranks.map((r) => r.name))}>
              <LuDownload size={14} aria-hidden /> Template
            </Button>
            <Button type="button" size="sm" onClick={() => setUploading(true)}>
              <LuUpload size={14} aria-hidden /> Upload
            </Button>
          </div>
        ) : undefined
      }
      bodyClassName="space-y-4"
    >
      {years.length > 0 ? (
        <ul aria-label="Years uploaded" className="flex flex-wrap gap-2">
          {years.map((y) => (
            <li
              key={y.year}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface py-0.5 pl-3 pr-1 text-sm"
            >
              <span className="tabular-nums text-foreground">{y.year}</span>
              <span className="text-xs tabular-nums text-muted">{y.count}</span>
              {canManage ? (
                <button
                  type="button"
                  onClick={() => setDeleting(y.year)}
                  aria-label={`Delete past records for ${y.year}`}
                  className="flex size-6 items-center justify-center rounded-full text-muted transition-colors hover:bg-danger/10 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <LuTrash2 size={12} aria-hidden />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <TableToolbar
        search={{ value: table.query, onChange: table.setQuery, placeholder: "Search name, chapter or rank…" }}
        filters={
          years.length > 1 ? (
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger aria-label="Year" className="sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All years</SelectItem>
                {years.map((y) => (
                  <SelectItem key={y.year} value={String(y.year)}>
                    {y.year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null
        }
      />
      <DataTable
        aria-label="Past ranking records"
        columns={COLUMNS}
        rows={table.pageRows}
        getRowId={(r) => r.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage="We couldn't load past records."
        onRetry={() => refetch()}
        sort={table.sort}
        onSortChange={table.setSort}
        renderCard={(r) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{r.fullName}</p>
              <p className="truncate text-xs text-muted">
                {r.year} · {r.rank}
                {r.chapter ? ` · ${r.chapter}` : ""}
                {r.score != null ? ` · ${r.score}` : ""}
              </p>
            </div>
            <ResultPill result={r.result} />
          </div>
        )}
        emptyState={
          <EmptyState
            icon={LuArchive}
            title={table.query ? "No records match your search" : "No past records yet"}
            description={table.query ? undefined : "Download the template, fill in an earlier year's results and upload it."}
          />
        }
        summary={`${table.total} record${table.total === 1 ? "" : "s"}`}
        pagination={{ page: table.page, totalPages: table.totalPages, onPageChange: table.setPage }}
        minWidth={640}
      />

      <UploadRecordsDrawer open={uploading} onClose={() => setUploading(false)} />
      <ConfirmDialog
        isOpen={deleting != null}
        title={`Delete ${deleting ?? ""} records?`}
        message={`Every past record for ${deleting ?? "this year"} is removed from the history. You can upload the year again afterwards.`}
        confirmLabel="Delete"
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
      />
    </Panel>
  );
}

function UploadRecordsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadPastRecords();
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<{ rows: PastRecordInput[]; issues: RecordIssue[]; years: number[] } | null>(null);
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
      setParsed(await parseRecordsFile(file));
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

  const byYear = useMemo(() => {
    const counts = new Map<number, number>();
    for (const r of parsed?.rows ?? []) counts.set(r.year, (counts.get(r.year) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => a[0] - b[0]);
  }, [parsed]);

  const submit = async () => {
    if (!parsed || parsed.rows.length === 0) return;
    if (parsed.issues.length > 0) {
      return errorToast("Fix the rows listed and upload the file again. A year is saved whole, so nothing is missed.", "Rows need fixing");
    }
    try {
      const result = await upload.mutateAsync(parsed.rows);
      successToast(`${result.saved} past record${result.saved === 1 ? "" : "s"} saved for ${result.years.join(", ")}.`);
      close();
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to upload.", "Not saved");
    }
  };

  return (
    <FormDrawer
      open={open}
      size="lg"
      title="Upload past records"
      description="Use the past records template. A file can hold several years; each year must not already be in the portal."
      onSubmit={submit}
      onCancel={close}
      submitting={upload.isPending}
      submitDisabled={!parsed || parsed.rows.length === 0 || parsed.issues.length > 0}
      submitLabel={parsed?.rows.length ? `Save ${parsed.rows.length} record${parsed.rows.length === 1 ? "" : "s"}` : "Save records"}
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
        <span className="text-sm font-medium text-foreground">{reading ? "Reading the file…" : (fileName ?? "Choose the filled-in template")}</span>
        <span className="text-xs text-muted">{fileName ? "Choose another file" : "Excel (.xlsx) or CSV"}</span>
      </button>

      {parsed ? (
        <div className="space-y-3">
          {byYear.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {byYear.map(([y, count]) => (
                <li key={y} className="rounded-full bg-surface-secondary px-3 py-1 text-sm">
                  <span className="font-medium tabular-nums text-foreground">{y}</span>{" "}
                  <span className="tabular-nums text-muted">· {count}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {parsed.issues.length > 0 ? (
            <div className="rounded-xl border border-danger/20">
              <p className="flex items-center gap-2 border-b border-danger/10 bg-danger/5 px-4 py-2.5 text-sm font-medium text-danger">
                <LuCircleAlert size={15} aria-hidden />
                {parsed.issues.length} row{parsed.issues.length === 1 ? " needs" : "s need"} fixing before you can save
              </p>
              <ul className="max-h-64 divide-y divide-border overflow-y-auto text-sm">
                {parsed.issues.map((issue) => (
                  <li key={issue.row} className="flex gap-3 px-4 py-2">
                    <span className="w-14 shrink-0 text-xs text-muted">Row {issue.row}</span>
                    <span className="text-xs text-foreground">{issue.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : parsed.rows.length === 0 ? (
            <p className="text-sm text-muted">The file has no records.</p>
          ) : null}
        </div>
      ) : null}
    </FormDrawer>
  );
}
