import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdminChapters } from "@/lib/api/chapter-admin";

/**
 * Chapter a counsellor or executive counts in as a member, from the active
 * chapters of `churchId`. With no value the church's default chapter is
 * shown (the API uses it when no chapter is sent).
 */
export function LeaderChapterSelect({
  churchId,
  value,
  onChange,
  label = "Counts in chapter",
}: {
  churchId: string | null;
  value: string | null;
  onChange: (chapterId: string) => void;
  label?: string;
}) {
  const { data: chapters = [], isLoading } = useAdminChapters(churchId);
  const defaultChapter = chapters.find((c) => c.isDefault);
  // A saved chapter that is no longer listed (e.g. closed) shows the default.
  const selected = (value && chapters.some((c) => c.id === value) ? value : defaultChapter?.id) ?? "";
  const ordered = [...chapters].sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name));

  return (
    <div className="space-y-1.5">
      <Select label={label} value={selected} onValueChange={onChange} disabled={!churchId || isLoading}>
        <SelectTrigger>
          <SelectValue
            placeholder={!churchId ? "Choose the church first" : isLoading ? "Loading chapters…" : "Default chapter"}
          />
        </SelectTrigger>
        <SelectContent>
          {ordered.map((c) => (
            <SelectItem key={c.id} value={c.id} textValue={c.name}>
              {c.name}
              {c.isDefault ? <span className="ml-1.5 text-xs text-text-muted">· default</span> : null}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-text-muted">
        They are counted in this chapter and listed among its members in the chapter portal.
      </p>
    </div>
  );
}
