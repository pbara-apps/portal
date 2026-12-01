import { useEffect, useState } from "react";
import { LuCheck, LuLink, LuLoaderCircle, LuSearch, LuUserPlus } from "react-icons/lu";
import { initials } from "@/components/layout/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { LeaderChapterSelect } from "@/features/admin/components/shared/LeaderChapterSelect";
import { primaryMemberNumber } from "@/features/chapter/lib/ran-number";
import { useAdminMembers } from "@/lib/api/chapter-admin";
import { cn } from "@/lib/utils";
import type { AdminExecutive } from "@/types/admin";

export type MembershipMode = "create" | "link";

export type MembershipValue = {
  mode: MembershipMode;
  /** Linked member record ("link" mode). */
  memberId: string | null;
  /** Chapter of their own executive record ("create" mode). Null → default chapter. */
  chapterId: string | null;
};

/** Initial value from a saved executive: own record → "create" mode, linked record → "link" mode. */
export function membershipFrom(executive?: AdminExecutive): MembershipValue {
  const member = executive?.member;
  if (member && !member.isOwnRecord) return { mode: "link", memberId: member.id, chapterId: null };
  return { mode: "create", memberId: null, chapterId: member?.chapter?.id ?? null };
}

const TYPE_LABEL: Record<string, string> = { counsellor: "Counsellor", executive: "Executive" };

/**
 * How an executive counts as a member of their church: link their existing
 * member record (an ambassador or the counsellor, so they aren't counted
 * twice), or give them their own executive member record in a chapter.
 */
export function ExecutiveMembershipField({
  churchId,
  executive,
  value,
  onChange,
  error,
}: {
  churchId: string | null;
  executive?: AdminExecutive;
  value: MembershipValue;
  onChange: (value: MembershipValue) => void;
  error?: string;
}) {
  const ownRecord = executive?.member?.isOwnRecord ? executive.member : null;

  return (
    <fieldset className="space-y-4 rounded-2xl border border-text-dark/10 bg-background/50 p-4">
      <legend className="sr-only">Membership</legend>
      <div>
        <p className="text-sm font-semibold text-text-dark">Membership</p>
        <p className="mt-0.5 text-xs text-text-muted">
          Executives count as members of their church and appear in its chapter portal.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface p-1 ring-1 ring-text-dark/5" role="radiogroup" aria-label="Membership">
        <ModeButton
          active={value.mode === "create"}
          icon={<LuUserPlus size={14} aria-hidden />}
          label={ownRecord ? "Own member record" : "New member record"}
          onClick={() => onChange({ ...value, mode: "create" })}
        />
        <ModeButton
          active={value.mode === "link"}
          icon={<LuLink size={14} aria-hidden />}
          label="Already a member"
          onClick={() => onChange({ ...value, mode: "link" })}
        />
      </div>

      {value.mode === "create" ? (
        <div className="space-y-3">
          {ownRecord ? (
            <p className="text-xs text-text-muted">
              Member ID <span className="font-mono text-text-dark">
                {primaryMemberNumber({ ranNumber: ownRecord.ranNumber, memberId: ownRecord.memberNumber }, "—")}
              </span>
              {ownRecord.status !== "active" ? " · will be reactivated on save" : null}
            </p>
          ) : (
            <p className="text-xs text-text-muted">
              A member record with a member ID is created when you save. Use this when they aren't an ambassador or
              the counsellor already.
            </p>
          )}
          <LeaderChapterSelect
            churchId={churchId}
            value={value.chapterId}
            onChange={(chapterId) => onChange({ ...value, chapterId })}
          />
        </div>
      ) : (
        <MemberSearch
          churchId={churchId}
          selectedId={value.memberId}
          selectedFallback={executive?.member && !executive.member.isOwnRecord ? executive.member : null}
          onSelect={(memberId) => onChange({ ...value, memberId })}
          error={error}
        />
      )}
    </fieldset>
  );
}

function ModeButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
        active ? "bg-primary text-white shadow-sm" : "text-text-muted hover:text-primary",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

/** Searches the church's approved members and picks one. */
function MemberSearch({
  churchId,
  selectedId,
  selectedFallback,
  onSelect,
  error,
}: {
  churchId: string | null;
  selectedId: string | null;
  selectedFallback: NonNullable<AdminExecutive["member"]> | null;
  onSelect: (memberId: string) => void;
  error?: string;
}) {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(search.trim()), 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const { data, isFetching } = useAdminMembers({
    churchId: churchId ?? undefined,
    status: "active",
    search: debounced || undefined,
    page: 1,
    limit: 8,
  });
  const members = churchId ? (data?.items ?? []) : [];

  if (!churchId) {
    return <p className="text-xs text-text-muted">Choose the executive's church first.</p>;
  }

  const selectedListed = members.some((m) => m.id === selectedId);

  return (
    <div className="space-y-2">
      <Input
        label="Find their member record"
        placeholder="Search by name or member ID…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        startContent={<LuSearch size={15} className="text-text-muted" />}
        endContent={
          isFetching ? <LuLoaderCircle size={15} className="animate-spin text-text-muted" aria-label="Searching" /> : null
        }
        error={error}
      />

      {selectedFallback && selectedId === selectedFallback.id && !selectedListed ? (
        <MemberOption
          selected
          name={selectedFallback.fullName}
          memberNumber={selectedFallback.ranNumber ?? selectedFallback.memberNumber}
          detail={selectedFallback.chapter?.name ?? null}
          tag={TYPE_LABEL[selectedFallback.memberType]}
          onClick={() => onSelect(selectedFallback.id)}
        />
      ) : null}

      <ul className="max-h-64 space-y-1 overflow-y-auto" aria-label="Members">
        {members.map((m) => (
          <li key={m.id}>
            <MemberOption
              selected={m.id === selectedId}
              photo={m.photo}
              name={m.fullName}
              memberNumber={primaryMemberNumber(m) || null}
              detail={[m.chapter?.name, m.rank?.name].filter(Boolean).join(" · ") || null}
              tag={TYPE_LABEL[m.memberType]}
              onClick={() => onSelect(m.id)}
            />
          </li>
        ))}
      </ul>

      {!isFetching && members.length === 0 ? (
        <p className="py-3 text-center text-xs text-text-muted">
          {debounced ? "No approved member of this church matches." : "This church has no approved members yet."}
        </p>
      ) : null}
    </div>
  );
}

function MemberOption({
  selected,
  photo,
  name,
  memberNumber,
  detail,
  tag,
  onClick,
}: {
  selected: boolean;
  photo?: string | null;
  name: string;
  memberNumber: string | null;
  detail: string | null;
  tag?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors",
        selected ? "border-primary/40 bg-primary/[0.05]" : "border-transparent hover:bg-surface",
      )}
    >
      <Avatar className="size-8">
        {photo ? <AvatarImage src={photo} alt="" /> : null}
        <AvatarFallback className="text-[11px]">{initials(name)}</AvatarFallback>
      </Avatar>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-text-dark">{name}</span>
          {tag ? (
            <span className="shrink-0 rounded-full bg-primary/[0.07] px-1.5 py-px text-[10px] font-semibold text-primary">{tag}</span>
          ) : null}
        </span>
        <span className="block truncate text-xs text-text-muted">
          {[memberNumber, detail].filter(Boolean).join(" · ") || "—"}
        </span>
      </span>
      {selected ? <LuCheck size={16} className="shrink-0 text-primary" aria-hidden /> : null}
    </button>
  );
}
