import { useMemo, useState } from "react";
import { LuArrowRight, LuClipboardPen, LuDownload, LuFileText, LuReceipt, LuTrash2, LuUsers } from "react-icons/lu";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { RowActions } from "@/components/shared/RowActions";
import { TableToolbar } from "@/components/shared/TableToolbar";
import { errorToast, successToast } from "@/components/shared/toast-notification";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MemberAvatar } from "@/features/chapter/components/MemberAvatar";
import { MemberNumber } from "@/features/chapter/components/MemberNumber";
import { formatDate } from "@/features/chapter/lib/member-utils";
import { useClientTable } from "@/hooks/useClientTable";
import { exportRankingExcel, exportRankingPdf } from "@/lib/export/ranking";
import { useRemoveRankingRegistration } from "@/lib/api/ranking";
import { cn } from "@/lib/utils";
import { naira } from "@/types/finance";
import {
  candidateResult,
  isResultsStage,
  RANKING_PAYMENT_CLASSES,
  RANKING_PAYMENT_LABELS,
  RANKING_RESULT_LABELS,
  type RankingResult,
  type RankingPayment,
  type RankingPaymentStatus,
  type RankingRegistration,
  type RankingSessionDetail,
} from "@/types/ranking";
import { ResultPill } from "./ResultPill";

const ALL = "all";
const NOT_RECORDED = "none";

function PaymentPill({ status }: { status: RankingPaymentStatus }) {
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold", RANKING_PAYMENT_CLASSES[status])}>
      {RANKING_PAYMENT_LABELS[status]}
    </span>
  );
}

function Candidate({ r }: { r: RankingRegistration }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <MemberAvatar photo={r.member.photo} name={r.member.fullName} size={34} />
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{r.member.fullName}</p>
        <MemberNumber member={r.member} fallback="" className="block truncate" />
      </div>
    </div>
  );
}

function RankStep({ r }: { r: RankingRegistration }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm">
      <span className="text-muted">{r.fromRank.name}</span>
      <LuArrowRight size={13} aria-label="to" className="text-muted" />
      <span className="font-medium text-foreground">{r.examRank.name}</span>
    </span>
  );
}

/** Score and result columns, shown from results entry on. */
function resultColumns(passMark: number | null, published: boolean): DataTableColumn<RankingRegistration>[] {
  return [
    {
      id: "score",
      header: "Score",
      sortable: true,
      align: "end",
      className: "w-24",
      cell: (r) =>
        r.attended === false ? (
          <span className="text-xs text-muted">Absent</span>
        ) : r.score != null ? (
          <span className="font-medium tabular-nums text-foreground">{r.score}</span>
        ) : (
          <span className="text-xs text-muted">—</span>
        ),
    },
    {
      id: "result",
      header: "Result",
      className: "w-32",
      cell: (r) => {
        const result = candidateResult(r, passMark);
        if (!result) return <span className="text-xs text-muted">Not recorded</span>;
        return (
          <div className="space-y-0.5">
            <ResultPill result={result} provisional={!published} />
            {r.promoted ? <span className="block text-[11px] text-success">Promoted</span> : null}
          </div>
        );
      },
    },
  ];
}

const CANDIDATE_COLUMNS: DataTableColumn<RankingRegistration>[] = [
  {
    id: "number",
    header: "Candidate no.",
    sortable: true,
    className: "w-36",
    cell: (r) => <span className="font-mono text-[13px] tabular-nums text-foreground">{r.candidateNumber}</span>,
  },
  { id: "name", header: "Ambassador", sortable: true, isRowHeader: true, cell: (r) => <Candidate r={r} /> },
  {
    id: "chapter",
    header: "Chapter",
    sortable: true,
    cell: (r) => (
      <div className="min-w-0 text-sm">
        <p className="truncate">{r.chapter.name}</p>
        <p className="truncate text-xs text-muted">{r.church.name}</p>
      </div>
    ),
  },
  { id: "rank", header: "Rank", sortable: true, cell: (r) => <RankStep r={r} /> },
  {
    id: "payment",
    header: "Payment",
    hideBelow: "lg",
    cell: (r) => (r.payment ? <PaymentPill status={r.payment.status} /> : <span className="text-xs text-muted">Free</span>),
  },
  {
    id: "registered",
    header: "Registered",
    hideBelow: "xl",
    cell: (r) => (
      <div className="text-sm">
        {formatDate(r.createdAt)}
        {r.registeredBy ? <span className="block text-xs text-muted">by {r.registeredBy}</span> : null}
      </div>
    ),
  },
];

/**
 * Every candidate in the session: search, filter by chapter or exam rank,
 * export what's shown, and remove one while registration stages last.
 */
export function CandidatesTable({
  detail,
  isLoading,
  canManage,
  onEnterResult,
}: {
  detail?: RankingSessionDetail;
  isLoading: boolean;
  /** Ranking officers; others get no row actions. */
  canManage: boolean;
  onEnterResult: (registration: RankingRegistration) => void;
}) {
  const registrations = useMemo(() => detail?.registrations ?? [], [detail]);
  const [chapterId, setChapterId] = useState(ALL);
  const [rankId, setRankId] = useState(ALL);
  const [resultFilter, setResultFilter] = useState<RankingResult | typeof ALL | typeof NOT_RECORDED>(ALL);
  const [removing, setRemoving] = useState<RankingRegistration | null>(null);
  const remove = useRemoveRankingRegistration();
  const stage = detail?.session.stage;
  const canRemove = canManage && (stage === "registration_open" || stage === "registration_closed");
  const showResults = stage ? isResultsStage(stage) : false;
  const enteringResults = canManage && stage === "results_entry";
  const published = stage === "published" || stage === "archived";
  const passMark = detail?.session.passMark ?? null;
  const columns = useMemo(() => {
    if (!showResults) return CANDIDATE_COLUMNS;
    // Results replace the "registered" column.
    return [...CANDIDATE_COLUMNS.filter((c) => c.id !== "registered"), ...resultColumns(passMark, published)];
  }, [showResults, passMark, published]);

  const chapterOptions = useMemo(
    () => [...new Map(registrations.map((r) => [r.chapter.id, r.chapter.name])).entries()].sort((a, b) => a[1].localeCompare(b[1])),
    [registrations],
  );
  const rankOptions = useMemo(
    () => [...new Map(registrations.map((r) => [r.examRank.id, r.examRank.name])).entries()],
    [registrations],
  );

  const filtered = registrations.filter((r) => {
    if (chapterId !== ALL && r.chapter.id !== chapterId) return false;
    if (rankId !== ALL && r.examRank.id !== rankId) return false;
    if (resultFilter === ALL) return true;
    const result = candidateResult(r, passMark);
    return resultFilter === NOT_RECORDED ? result === null : result === resultFilter;
  });
  const table = useClientTable({
    rows: filtered,
    searchText: (r) => `${r.candidateNumber} ${r.member.fullName} ${r.member.ranNumber ?? ""} ${r.member.memberId ?? ""} ${r.chapter.name} ${r.church.name}`,
    sortValue: (r, column) =>
      column === "name"
        ? r.member.fullName
        : column === "chapter"
          ? r.chapter.name
          : column === "rank"
            ? r.examRank.name
            : column === "score"
              ? (r.score ?? -1)
              : r.candidateNumber,
    initialSort: { column: "number", direction: "ascending" },
    resetKey: `${chapterId}|${rankId}|${resultFilter}`,
  });
  const filtering = table.query.trim() !== "" || chapterId !== ALL || rankId !== ALL || resultFilter !== ALL;
  // Exports follow the search, filters and sort, so a single chapter's list is one click away.
  const exportRows = table.filteredRows;
  const exportLabel = chapterId !== ALL ? chapterOptions.find(([id]) => id === chapterId)?.[1] : undefined;
  const exportChapters = detail?.chapters.filter((c) => chapterId === ALL || c.chapter.id === chapterId);

  const handleRemove = async () => {
    if (!removing) return;
    try {
      await remove.mutateAsync(removing.id);
      successToast(`${removing.member.fullName} removed.`);
      setRemoving(null);
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to remove.", "Not removed");
    }
  };

  return (
    <div className="space-y-3">
      <TableToolbar
        search={{ value: table.query, onChange: table.setQuery, placeholder: "Search name, candidate no. or RAN…" }}
        filters={
          <>
            <Select value={chapterId} onValueChange={setChapterId}>
              <SelectTrigger aria-label="Chapter" className="sm:w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All chapters</SelectItem>
                {chapterOptions.map(([id, name]) => (
                  <SelectItem key={id} value={id}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={rankId} onValueChange={setRankId}>
              <SelectTrigger aria-label="Exam rank" className="sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All exam ranks</SelectItem>
                {rankOptions.map(([id, name]) => (
                  <SelectItem key={id} value={id}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {showResults ? (
              <Select value={resultFilter} onValueChange={(v) => setResultFilter(v as typeof resultFilter)}>
                <SelectTrigger aria-label="Result" className="sm:w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All results</SelectItem>
                  {(Object.keys(RANKING_RESULT_LABELS) as RankingResult[]).map((r) => (
                    <SelectItem key={r} value={r}>
                      {RANKING_RESULT_LABELS[r]}
                    </SelectItem>
                  ))}
                  {published ? null : <SelectItem value={NOT_RECORDED}>Not recorded</SelectItem>}
                </SelectContent>
              </Select>
            ) : null}
          </>
        }
        actions={
          detail ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={exportRows.length === 0}
                onClick={() => exportRankingExcel(detail.session, exportRows, exportChapters, exportLabel)}
              >
                <LuDownload size={15} aria-hidden />
                Excel
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={exportRows.length === 0}
                onClick={() => exportRankingPdf(detail.session, exportRows, exportChapters, exportLabel)}
              >
                <LuFileText size={15} aria-hidden />
                PDF
              </Button>
            </>
          ) : null
        }
      />
      <DataTable
        aria-label="Ranking candidates"
        columns={columns}
        rows={table.pageRows}
        getRowId={(r) => r.id}
        getRowLabel={(r) => r.member.fullName}
        isLoading={isLoading}
        sort={table.sort}
        onSortChange={table.setSort}
        rowActions={
          canRemove
            ? (r) => (
                <RowActions
                  label={`Actions for ${r.member.fullName}`}
                  actions={[{ label: "Remove candidate", icon: LuTrash2, danger: true, onAction: () => setRemoving(r) }]}
                />
              )
            : enteringResults
              ? (r) => (
                  <RowActions
                    label={`Actions for ${r.member.fullName}`}
                    actions={[{ label: "Enter result", icon: LuClipboardPen, onAction: () => onEnterResult(r) }]}
                  />
                )
              : undefined
        }
        renderCard={(r) => (
          <div className="space-y-2">
            <Candidate r={r} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-[46px] text-xs text-muted">
              <span className="font-mono text-foreground">{r.candidateNumber}</span>
              <RankStep r={r} />
              <span>{r.chapter.name}</span>
              {showResults ? (
                <>
                  {r.score != null ? <span className="tabular-nums text-foreground">{r.score}</span> : null}
                  {candidateResult(r, passMark) ? (
                    <ResultPill result={candidateResult(r, passMark) as RankingResult} provisional={!published} />
                  ) : null}
                </>
              ) : r.payment ? (
                <PaymentPill status={r.payment.status} />
              ) : null}
            </div>
          </div>
        )}
        emptyState={
          filtering ? (
            <EmptyState icon={LuUsers} title="No candidates match your filters" />
          ) : (
            <EmptyState
              icon={LuUsers}
              title="No candidates yet"
              description={
                stage === "draft"
                  ? "Open registration so chapters can register their ambassadors."
                  : "Candidates appear here as chapters register them."
              }
            />
          )
        }
        summary={`${table.total} candidate${table.total === 1 ? "" : "s"}`}
        pagination={{ page: table.page, totalPages: table.totalPages, onPageChange: table.setPage }}
        minWidth={820}
      />

      <ConfirmDialog
        isOpen={!!removing}
        title="Remove candidate?"
        message={`${removing?.member.fullName ?? "This ambassador"} (${removing?.candidateNumber ?? ""}) will be taken off the list.${
          removing?.payment?.status === "verified"
            ? " His payment is already confirmed and stays as received; settle any refund with the chapter."
            : removing?.payment
              ? " The payment he was registered with goes down by one fee."
              : ""
        }`}
        confirmLabel="Remove"
        loading={remove.isPending}
        onClose={() => setRemoving(null)}
        onConfirm={handleRemove}
      />
    </div>
  );
}

const PAYMENT_COLUMNS: DataTableColumn<RankingPayment>[] = [
  {
    id: "chapter",
    header: "Chapter",
    sortable: true,
    isRowHeader: true,
    cell: (p) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{p.chapter.name}</p>
        <p className="truncate text-xs text-muted">{p.church.name}</p>
      </div>
    ),
  },
  {
    id: "amount",
    header: "Amount",
    sortable: true,
    align: "end",
    cell: (p) => (
      <div>
        <p className="font-medium tabular-nums text-foreground">{naira(p.amount)}</p>
        <p className="text-xs tabular-nums text-muted">
          {p.candidates} candidate{p.candidates === 1 ? "" : "s"}
        </p>
      </div>
    ),
  },
  {
    id: "paid",
    header: "Paid on",
    sortable: true,
    hideBelow: "md",
    cell: (p) => (
      <div className="text-sm">
        <span className="whitespace-nowrap">{formatDate(p.paidOn)}</span>
        {p.reference ? <span className="block truncate text-xs text-muted">Ref {p.reference}</span> : null}
      </div>
    ),
  },
  {
    id: "by",
    header: "Submitted by",
    hideBelow: "xl",
    cell: (p) => <span className="text-sm text-muted">{p.submittedBy ?? "—"}</span>,
  },
  {
    id: "status",
    header: "Status",
    className: "w-48",
    cell: (p) => (
      <div className="space-y-1">
        <PaymentPill status={p.status} />
        {p.receiptNumber ? (
          <span className="flex items-center gap-1 font-mono text-xs text-success">
            <LuReceipt size={12} aria-hidden />
            {p.receiptNumber}
          </span>
        ) : null}
        {p.status === "rejected" && p.reviewNote ? <p className="line-clamp-2 text-xs text-danger">{p.reviewNote}</p> : null}
      </div>
    ),
  },
];

const openProof = (p: RankingPayment) => window.open(p.proofUrl, "_blank", "noopener,noreferrer");

/**
 * The fee payments chapters sent with their registrations, one per batch
 * of candidates. Finance verifies or rejects them in its payments queue
 * (Dues & Levies); here the ranking officer follows where each one stands.
 */
export function RankingPaymentsTable({ detail, isLoading }: { detail?: RankingSessionDetail; isLoading: boolean }) {
  const payments = useMemo(() => detail?.payments ?? [], [detail]);
  const hasPending = payments.some((p) => p.status === "pending");
  const [status, setStatus] = useState<RankingPaymentStatus | typeof ALL>(hasPending ? "pending" : ALL);
  const table = useClientTable({
    rows: payments.filter((p) => status === ALL || p.status === status),
    searchText: (p) => `${p.chapter.name} ${p.church.name} ${p.reference ?? ""} ${p.submittedBy ?? ""}`,
    sortValue: (p, column) =>
      column === "amount" ? p.amount : column === "paid" ? p.paidOn : column === "chapter" ? p.chapter.name : p.createdAt,
    resetKey: status,
  });

  return (
    <div className="space-y-3">
      <TableToolbar
        search={{ value: table.query, onChange: table.setQuery, placeholder: "Search chapter, church or reference…" }}
        filters={
          <Select value={status} onValueChange={(v) => setStatus(v as RankingPaymentStatus | typeof ALL)}>
            <SelectTrigger aria-label="Payment status" className="sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All payments</SelectItem>
              {(Object.keys(RANKING_PAYMENT_LABELS) as RankingPaymentStatus[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {RANKING_PAYMENT_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
      <DataTable
        aria-label="Ranking payments"
        columns={PAYMENT_COLUMNS}
        rows={table.pageRows}
        getRowId={(p) => p.id}
        getRowLabel={(p) => `${p.chapter.name} ${naira(p.amount)}`}
        isLoading={isLoading}
        sort={table.sort}
        onSortChange={table.setSort}
        rowActions={(p) => (
          <RowActions
            label={`Actions for ${p.chapter.name}'s payment`}
            actions={[{ label: "View proof of payment", icon: LuFileText, onAction: () => openProof(p) }]}
          />
        )}
        renderCard={(p) => (
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 truncate font-medium text-foreground">{p.chapter.name}</p>
              <span className="font-medium tabular-nums text-foreground">{naira(p.amount)}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>
                {p.candidates} candidate{p.candidates === 1 ? "" : "s"} · {formatDate(p.paidOn)}
              </span>
              <PaymentPill status={p.status} />
            </div>
            {p.status === "rejected" && p.reviewNote ? <p className="text-xs text-danger">{p.reviewNote}</p> : null}
          </div>
        )}
        emptyState={
          <EmptyState
            icon={LuReceipt}
            title={
              detail?.session.fee === 0
                ? "This session is free"
                : status === "pending"
                  ? "No payments waiting"
                  : table.query || status !== ALL
                    ? "No payments match your filters"
                    : "No payments yet"
            }
            description={
              detail?.session.fee === 0
                ? undefined
                : "Chapters pay when they register candidates. Finance verifies each payment on Dues & Levies."
            }
          />
        }
        summary={`${table.total} payment${table.total === 1 ? "" : "s"}${
          detail?.session.fee ? ` · ${naira(detail.session.fee)} per candidate · finance verifies them on Dues & Levies` : ""
        }`}
        pagination={{ page: table.page, totalPages: table.totalPages, onPageChange: table.setPage }}
        minWidth={760}
      />

    </div>
  );
}
