import { LuLayers } from "react-icons/lu";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { TableToolbar } from "@/components/shared/TableToolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useClientTable } from "@/hooks/useClientTable";
import { useAdminChapters } from "@/lib/api/chapter-admin";
import type { AdminChapterRow } from "@/types/chapter-admin";

const notSet = <span className="text-muted">Not set</span>;

const COLUMNS: DataTableColumn<AdminChapterRow>[] = [
  {
    id: "name",
    header: "Chapter",
    sortable: true,
    isRowHeader: true,
    cell: (c) => (
      <div className="flex items-center gap-2">
        <span className="font-medium text-foreground">{c.name}</span>
        {c.isDefault ? <Badge variant="outline">Default</Badge> : null}
      </div>
    ),
  },
  { id: "church", header: "Church", sortable: true, cell: (c) => c.church?.name ?? "—" },
  {
    id: "members",
    header: "Active members",
    sortable: true,
    align: "end",
    cell: (c) => <span className="font-medium tabular-nums">{c.activeMembers.toLocaleString()}</span>,
  },
  { id: "president", header: "President", hideBelow: "lg", cell: (c) => c.president ?? notSet },
  { id: "secretary", header: "Secretary", hideBelow: "xl", cell: (c) => c.secretary ?? notSet },
];

/** Every active chapter, with its church, member count and officers. */
export function ChapterList() {
  const { data: chapters = [], isLoading, isError, refetch } = useAdminChapters();
  const table = useClientTable({
    rows: chapters,
    searchText: (c) => `${c.name} ${c.church?.name ?? ""}`,
    sortValue: (c, column) => (column === "church" ? c.church?.name : column === "members" ? c.activeMembers : c.name),
  });
  const totalMembers = chapters.reduce((sum, c) => sum + c.activeMembers, 0);

  return (
    <div className="space-y-3">
      <TableToolbar search={{ value: table.query, onChange: table.setQuery, placeholder: "Search chapter or church…" }} />
      <DataTable
        aria-label="Chapters"
        columns={COLUMNS}
        rows={table.pageRows}
        getRowId={(c) => c.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage="We couldn't load chapters."
        onRetry={() => refetch()}
        sort={table.sort}
        onSortChange={table.setSort}
        renderCard={(c) => (
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-foreground">{c.name}</p>
              {c.isDefault ? <Badge variant="outline">Default</Badge> : null}
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {c.church?.name ?? "—"} · {c.activeMembers} active member{c.activeMembers === 1 ? "" : "s"}
            </p>
          </div>
        )}
        emptyState={
          <EmptyState
            icon={LuLayers}
            title={table.query ? "No chapters match your search" : "No chapters yet"}
            action={
              table.query ? (
                <Button type="button" size="sm" variant="outline" onClick={() => table.setQuery("")}>
                  Clear search
                </Button>
              ) : undefined
            }
          />
        }
        summary={`${table.total} chapter${table.total === 1 ? "" : "s"} · ${totalMembers.toLocaleString()} active members`}
        pagination={{ page: table.page, totalPages: table.totalPages, onPageChange: table.setPage }}
        minWidth={720}
      />
    </div>
  );
}
