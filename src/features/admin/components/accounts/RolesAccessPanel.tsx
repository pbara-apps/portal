import { useMemo, useState } from "react";
import { LuEye, LuRotateCcw, LuShieldAlert, LuTriangleAlert } from "react-icons/lu";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { errorToast, successToast } from "@/components/shared/toast-notification";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { adminNavGroups } from "@/features/admin/components/layout/nav";
import { type AdminAccessMap, useAdminAccessSettings, useUpdateAdminAccess } from "@/lib/api/settings";
import { cn } from "@/lib/utils";

const GROUP_INFO: Record<string, { label: string; hint: string; duty?: boolean }> = {
  admin: { label: "Admin", hint: "Role" },
  editor: { label: "Editor", hint: "Role" },
  finance: { label: "Finance", hint: "Role" },
  viewer: { label: "Viewer", hint: "Role" },
  finance_officer: { label: "Finance officer", hint: "Duty", duty: true },
  ranking_officer: { label: "Ranking officer", hint: "Duty", duty: true },
};

const same = (a: string[] = [], b: string[] = []) => [...a].sort().join() === [...b].sort().join();

/**
 * Roles & access: which admin pages each role and duty can open. An account
 * sees a page when its role or any of its duties is ticked. Super admins see
 * everything; Accounts stays theirs alone. Seeing a page doesn't grant edits:
 * role and duty rules on each page still apply.
 */
export function RolesAccessPanel() {
  const { data, isLoading, isError, refetch } = useAdminAccessSettings();
  const save = useUpdateAdminAccess();
  const [draft, setDraft] = useState<AdminAccessMap | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const access = draft ?? data?.access ?? {};
  const groups = data?.groups ?? [];

  /** Nav sections, limited to the pages the server manages. */
  const sections = useMemo(() => {
    const known = new Set(data?.features ?? []);
    return adminNavGroups
      .map((g) => ({ ...g, items: g.items.filter((i) => i.feature && known.has(i.feature)) }))
      .filter((g) => g.items.length > 0);
  }, [data?.features]);

  const changed = useMemo(
    () => (data && draft ? data.features.filter((f) => !same(draft[f], data.access[f])) : []),
    [data, draft],
  );
  const isDefault = data ? data.features.every((f) => same(access[f], data.defaults[f])) : true;

  const toggle = (feature: string, group: string, on: boolean) => {
    const current = access[feature] ?? [];
    const next = on ? [...new Set([...current, group])] : current.filter((g) => g !== group);
    setDraft({ ...access, [feature]: next });
  };

  /** Ticks or clears a whole column. */
  const toggleColumn = (group: string, on: boolean) => {
    if (!data) return;
    const next = { ...access };
    for (const f of data.features) {
      const current = next[f] ?? [];
      next[f] = on ? [...new Set([...current, group])] : current.filter((g) => g !== group);
    }
    setDraft(next);
  };

  const handleSave = async () => {
    if (!draft) return;
    try {
      await save.mutateAsync(draft);
      setDraft(null);
      successToast("Access saved. Menus update the next time each person loads the portal.");
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to save.", "Error");
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center rounded-xl border border-border bg-surface py-16">
        <Spinner />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-xl border border-border bg-surface">
        <EmptyState
          tone="danger"
          icon={LuShieldAlert}
          title="We couldn't load roles & access"
          action={
            <Button type="button" size="sm" variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  const columnState = (group: string) => {
    const n = data.features.filter((f) => access[f]?.includes(group)).length;
    return n === 0 ? false : n === data.features.length ? true : ("indeterminate" as const);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <LuEye size={16} aria-hidden />
          </span>
          <div>
            <p className="text-sm font-medium text-foreground">Choose who sees each page</p>
            <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-muted">
              Someone sees a page when their role or one of their duties is ticked. Hidden pages leave the menu and are
              refused by the server. Seeing a page doesn't let them change things: edit rules still follow their role.
              Super admins always see everything.
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="shrink-0"
          disabled={isDefault}
          onClick={() => setConfirmReset(true)}
        >
          <LuRotateCcw size={14} aria-hidden />
          Reset to defaults
        </Button>
      </div>

      {/* Phones and tablets scroll the grid inside its own box; on desktop it
          flows with the page so the header can stick under the top bar. */}
      <div className="rounded-xl border border-border bg-surface">
        <div className="max-h-[70vh] overflow-auto rounded-xl lg:max-h-none lg:overflow-visible">
          <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
            <caption className="sr-only">Pages each role and duty can see</caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 top-0 z-30 rounded-tl-xl border-b border-border bg-surface px-4 py-3 text-left text-xs font-medium text-muted lg:top-16"
                >
                  Page
                </th>
                {groups.map((g, i) => {
                  const info = GROUP_INFO[g] ?? { label: g, hint: "" };
                  return (
                    <th
                      key={g}
                      scope="col"
                      className={cn(
                        "sticky top-0 z-20 border-b border-border bg-surface px-2 py-3 text-center align-bottom lg:top-16",
                        i === groups.length - 1 && "rounded-tr-xl",
                      )}
                    >
                      <div className="flex flex-col items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide",
                            info.duty ? "bg-gold/15 text-[#7a5f0c]" : "bg-foreground/[0.05] text-muted",
                          )}
                        >
                          {info.hint}
                        </span>
                        <span className="whitespace-nowrap text-xs font-semibold text-foreground">{info.label}</span>
                        <Checkbox
                          aria-label={`Tick every page for ${info.label}`}
                          checked={columnState(g)}
                          onCheckedChange={(on) => toggleColumn(g, on)}
                        />
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            {sections.map((section, si) => (
              <tbody key={section.id}>
                <tr>
                  <th
                    scope="rowgroup"
                    colSpan={groups.length + 1}
                    className="sticky left-0 border-b border-border bg-foreground/[0.025] px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted"
                  >
                    {section.label}
                  </th>
                </tr>
                {section.items.map((item, ii) => {
                  const feature = item.feature as string;
                  const Icon = item.icon;
                  const allowed = access[feature] ?? [];
                  const isChanged = changed.includes(feature);
                  return (
                    <tr key={feature} className="group">
                      <th
                        scope="row"
                        className={cn(
                          "sticky left-0 z-10 border-b border-border bg-surface px-4 py-2.5 text-left font-normal group-last:border-b-0",
                          si === sections.length - 1 && ii === section.items.length - 1 && "rounded-bl-xl",
                        )}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-foreground/[0.04] text-muted">
                            {Icon ? <Icon size={14} aria-hidden /> : null}
                          </span>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 whitespace-nowrap font-medium text-foreground">
                              {item.label}
                              {isChanged ? (
                                <span className="size-1.5 rounded-full bg-gold" aria-label="Unsaved change" />
                              ) : null}
                            </p>
                            {allowed.length === 0 ? (
                              <p className="flex items-center gap-1 text-[11px] text-[#9a6a00]">
                                <LuTriangleAlert size={11} aria-hidden />
                                Super admins only
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </th>
                      {groups.map((g) => (
                        <td key={g} className="border-b border-border px-2 py-2.5 text-center group-last:border-b-0">
                          <div className="flex justify-center">
                            <Checkbox
                              aria-label={`${GROUP_INFO[g]?.label ?? g} can see ${item.label}`}
                              checked={allowed.includes(g)}
                              onCheckedChange={(on) => toggle(feature, g, on)}
                            />
                          </div>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
        </div>
      </div>

      <p className="text-xs text-muted">
        Dashboard, Profile and shared lists (churches, ranks, offices, executives, chapters) stay open to every admin.
        Accounts and this page are for super admins only.
      </p>

      {draft && changed.length > 0 ? (
        <div className="sticky bottom-4 z-30 flex flex-col gap-3 rounded-xl border border-border bg-surface/95 p-3 shadow-[var(--surface-shadow)] backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <p className="px-1 text-sm text-foreground">
            <span className="font-medium tabular-nums">{changed.length}</span> page{changed.length === 1 ? "" : "s"}{" "}
            changed
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => setDraft(null)}>
              Discard
            </Button>
            <Button type="button" disabled={save.isPending} onClick={handleSave}>
              {save.isPending ? "Saving…" : "Save access"}
            </Button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={confirmReset}
        tone="accent"
        title="Reset to defaults?"
        message="Every role sees every page again, Ranking stays with ranking officers and Dues & Levies adds finance officers. Nothing is saved until you press Save access."
        confirmLabel="Reset"
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          setDraft({ ...data.defaults });
          setConfirmReset(false);
        }}
      />
    </div>
  );
}
