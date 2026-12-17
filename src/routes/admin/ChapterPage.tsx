import { useSearchParams } from "react-router-dom";
import { LuPlus } from "react-icons/lu";
import { PageHeader } from "@/components/shared/PageHeader";
import { ViewTabs } from "@/components/shared/ViewTabs";
import { Button } from "@/components/ui/button";
import { ChapterList } from "@/features/admin/components/churches/ChapterList";
import { ChapterRequestList } from "@/features/admin/components/churches/ChapterRequestList";
import { ChurchList } from "@/features/admin/components/churches/ChurchList";
import useCurrentUser from "@/hooks/useCurrentUser";
import { useChapterRequests } from "@/lib/api/chapter-admin";
import { useDrawer } from "@/store/useDrawer";
import { canWriteAdminContent } from "@/types/user";

type Tab = "churches" | "chapters" | "requests" | "rejected";

const TABS: { id: Tab; label: string }[] = [
  { id: "churches", label: "Churches" },
  { id: "chapters", label: "Chapters" },
  { id: "requests", label: "Chapter requests" },
  { id: "rejected", label: "Rejected requests" },
];

/**
 * Churches & Chapters: each church, the chapters under it, and counsellors'
 * requests to open new chapters. The tab lives in the URL (?tab=).
 */
export default function ChurchesAndChaptersPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get("tab"))?.id ?? "churches";
  const canManage = canWriteAdminContent(useCurrentUser((s) => s.user)?.role);
  const openDrawer = useDrawer((s) => s.openDrawer);
  const { data: pending } = useChapterRequests("pending");

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Churches & Chapters"
        description="Every church in the association and the chapters under it. Each church has a default chapter; counsellors request new ones and a super admin approves them."
        actions={
          canManage ? (
            <Button type="button" onClick={() => openDrawer("create-church")}>
              <LuPlus size={16} aria-hidden />
              Register church
            </Button>
          ) : null
        }
      />

      <ViewTabs
        aria-label="Churches and chapters views"
        tabs={TABS.map((t) => (t.id === "requests" ? { ...t, count: pending?.length } : t))}
        value={tab}
        onChange={(id) => setParams(id === "churches" ? {} : { tab: id })}
      />

      {tab === "churches" ? <ChurchList /> : null}
      {tab === "chapters" ? <ChapterList /> : null}
      {tab === "requests" || tab === "rejected" ? (
        <ChapterRequestList key={tab} status={tab === "requests" ? "pending" : "rejected"} />
      ) : null}
    </div>
  );
}
