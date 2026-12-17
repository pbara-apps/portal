import { useMemo, useState } from "react";
import { LuArrowRight, LuDownload, LuFileText, LuLayers, LuTrash2, LuUsers } from "react-icons/lu";
import { BillStatusPill } from "@/components/shared/BillStatusPill";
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
import { naira } from "@/types/finance";
import type { RankingChapterRow, RankingRegistration, RankingSessionDetail } from "@/types/ranking";

const ALL = "all";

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
export function CandidatesTable({ detail, isLoading }: { detail?: RankingSessionDetail; isLoading: boolean }) {
  const registrations = useMemo(() => detail?.registrations ?? [], [detail]);
  const [chapterId, setChapterId] = useState(ALL);
  const [rankId, setRankId] = useState(ALL);
  const [removing, setRemoving] = useState<RankingRegistration | null>(null);
  const remove = useRemoveRankingRegistration();
  const stage = detail?.session.stage;
  const canRemove = stage === "registration_open" || stage === "registration_closed";

  const chapterOptions = useMemo(
    () => [...new Map(registrations.map((r) => [r.chapter.id, r.chapter.name])).entries()].sort((a, b) => a[1].localeCompare(b[1])),
    [registrations],
  );
  const rankOptions = useMemo(
    () => [...new Map(registrations.map((r) => [r.examRank.id, r.examRank.name])).entries()],
    [registrations],
  );

  const filtered = registrations.filter(
    (r) => (chapterId === ALL || r.chapter.id === chapterId) && (rankId === ALL || r.examRank.id === rankId),
  );
  const table = useClientTable({
    rows: filtered,
    searchText: (r) => `${r.candidateNumber} ${r.member.fullName} ${r.member.ranNumber ?? ""} ${r.member.memberId ?? ""} ${r.chapter.name} ${r.church.name}`,
    sortValue: (r, column) =>
      column === "name" ? r.member.fullName : column === "chapter" ? r.chapter.name : column === "rank" ? r.examRank.name : r.candidateNumber,
    initialSort: { column: "number", direction: "ascending" },
    resetKey: `${chapterId}|${rankId}`,
  });
  const filtering = table.query.trim() !== "" || chapterId !== ALL || rankId !== ALL;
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
        columns={CANDIDATE_COLUMNS}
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
            : undefined
        }
        renderCard={(r) => (
          <div className="space-y-2">
            <Candidate r={r} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-[46px] text-xs text-muted">
              <span className="font-mono text-foreground">{r.candidateNumber}</span>
              <RankStep r={r} />
              <span>{r.chapter.name}</span>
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
        message={`${removing?.member.fullName ?? "This ambassador"} (${removing?.candidateNumber ?? ""}) will be taken off the list and the chapter's fee bill reduced.`}
        confirmLabel="Remove"
        loading={remove.isPending}
        onClose={() => setRemoving(null)}
        onConfirm={handleRemove}
      />
    </div>
  );
}

const CHAPTER_COLUMNS: DataTableColumn<RankingChapterRow>[] = [
  {
    id: "chapter",
    header: "Chapter",
    sortable: true,
    isRowHeader: true,
    cell: (c) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{c.chapter.name}</p>
        <p className="truncate text-xs text-muted">{c.church.name}</p>
      </div>
    ),
  },
  {
    id: "candidates",
    header: "Candidates",
    sortable: true,
    align: "end",
    cell: (c) => <span className="font-medium tabular-nums">{c.candidates}</span>,
  },
  { id: "fee", header: "Fee", align: "end", hideBelow: "md", cell: (c) => <span className="tabular-nums">{naira(c.bill?.amountDue ?? 0)}</span> },
  {
    id: "paid",
    header: "Paid",
    sortable: true,
    align: "end",
    cell: (c) => <span className="tabular-nums text-success">{naira(c.bill?.amountPaid ?? 0)}</span>,
  },
  {
    id: "balance",
    header: "Balance",
    sortable: true,
    align: "end",
    hideBelow: "lg",
    cell: (c) => (
      <span className={(c.bill?.balance ?? 0) > 0 ? "tabular-nums text-danger" : "tabular-nums"}>{naira(c.bill?.balance ?? 0)}</span>
    ),
  },
  {
    id: "status",
    header: "Payment",
    className: "w-44",
    cell: (c) => (c.bill ? <BillStatusPill status={c.bill.status} /> : <span className="text-xs text-muted">No fee</span>),
  },
];

/**
 * Each registering chapter with its candidates and fee bill. Payments are
 * verified by finance on Dues & Levies; this view only follows them.
 */
export function ChapterFeesTable({ detail, isLoading }: { detail?: RankingSessionDetail; isLoading: boolean }) {
  const table = useClientTable({
    rows: detail?.chapters ?? [],
    searchText: (c) => `${c.chapter.name} ${c.church.name}`,
    sortValue: (c, column) =>
      column === "candidates"
        ? c.candidates
        : column === "paid"
          ? (c.bill?.amountPaid ?? 0)
          : column === "balance"
            ? (c.bill?.balance ?? 0)
            : c.chapter.name,
  });

  return (
    <div className="space-y-3">
      <TableToolbar search={{ value: table.query, onChange: table.setQuery, placeholder: "Search chapter or church…" }} />
      <DataTable
        aria-label="Chapters and fees"
        columns={CHAPTER_COLUMNS}
        rows={table.pageRows}
        getRowId={(c) => c.chapter.id}
        isLoading={isLoading}
        sort={table.sort}
        onSortChange={table.setSort}
        renderCard={(c) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{c.chapter.name}</p>
              <p className="truncate text-xs text-muted">
                {c.church.name} · {c.candidates} candidate{c.candidates === 1 ? "" : "s"}
              </p>
              <p className="mt-1 text-xs tabular-nums text-muted">
                {naira(c.bill?.amountPaid ?? 0)} of {naira(c.bill?.amountDue ?? 0)} paid
              </p>
            </div>
            {c.bill ? <BillStatusPill status={c.bill.status} /> : null}
          </div>
        )}
        emptyState={
          <EmptyState
            icon={LuLayers}
            title={table.query ? "No chapters match your search" : "No chapters have registered yet"}
          />
        }
        summary={
          detail?.session.fee
            ? `${table.total} chapter${table.total === 1 ? "" : "s"} · ${naira(detail.session.fee)} per candidate · finance verifies payments on Dues & Levies`
            : `${table.total} chapter${table.total === 1 ? "" : "s"} · no fee for this session`
        }
        pagination={{ page: table.page, totalPages: table.totalPages, onPageChange: table.setPage }}
        minWidth={720}
      />
    </div>
  );
}
