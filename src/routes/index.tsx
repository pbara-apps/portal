import { lazy, type ReactNode } from "react";
import { RouterProvider as AriaRouterProvider } from "react-aria-components";
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  useHref,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { RouteErrorPage } from "@/components/RouteErrorPage";
import { SessionExpiredModal } from "@/components/SessionExpiredModal";
import type { FeatureKey } from "@/config/features";
import { ChapterShell } from "@/features/chapter/components/ChapterShell";
import { FeatureRoute } from "./FeatureRoute";
import { AdminLayout } from "./layouts/AdminLayout";
import { GuestGuard } from "./layouts/GuestGuard";

const LoginPage = lazy(() => import("./auth/LoginPage"));
const ForgotPasswordPage = lazy(() => import("./auth/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./auth/ResetPasswordPage"));
const FirstPasswordPage = lazy(() => import("./auth/FirstPasswordPage"));
const ChooseAreaPage = lazy(() => import("./auth/ChooseAreaPage"));
const DashboardPage = lazy(() => import("./admin/DashboardPage"));
const ExecutivePage = lazy(() => import("./admin/ExecutivePage"));
const OfficePage = lazy(() => import("./admin/OfficePage"));
const ChapterPage = lazy(() => import("./admin/ChapterPage"));
const RankPage = lazy(() => import("./admin/RankPage"));
const AdminAnnouncementsPage = lazy(() => import("./admin/AnnouncementsPage"));
const ActivityPage = lazy(() => import("./admin/ActivityPage"));
const AdminDuesPage = lazy(() => import("./admin/DuesPage"));
const MembersPage = lazy(() => import("./admin/MembersPage"));
const AchievementsAdminPage = lazy(() => import("./admin/AchievementsPage"));
const RecruitmentPage = lazy(() => import("./admin/RecruitmentPage"));
const PatronPage = lazy(() => import("./admin/PatronPage"));
const NewsPage = lazy(() => import("./admin/NewsPage"));
const EventPage = lazy(() => import("./admin/EventPage"));
const GalleryPage = lazy(() => import("./admin/GalleryPage"));
const ProgramPage = lazy(() => import("./admin/ProgramPage"));
const RegistrationPage = lazy(() => import("./admin/RegistrationPage"));
const AdministrativePage = lazy(() => import("./admin/AdministrativePage"));
const MessagesPage = lazy(() => import("./admin/MessagesPage"));
const SubscribersPage = lazy(() => import("./admin/SubscribersPage"));
const ProfilePage = lazy(() => import("./admin/ProfilePage"));
const AuditPage = lazy(() => import("./admin/AuditPage"));
const SettingsPage = lazy(() => import("./admin/SettingsPage"));
const AccountsPage = lazy(() => import("./admin/AccountsPage"));
const RankingPage = lazy(() => import("./admin/RankingPage"));
// Chapter portal (counsellors, presidents, secretaries)
const ChapterDashboardPage = lazy(() => import("../features/chapter/pages/ChapterDashboardPage"));
const ChapterMembersPage = lazy(() => import("../features/chapter/pages/ChapterMembersPage"));
const ChapterOfficersPage = lazy(() => import("../features/chapter/pages/ChapterOfficersPage"));
const ProgramsPage = lazy(() => import("../features/chapter/pages/ProgramsPage"));
const ChapterAchievementsPage = lazy(() => import("../features/chapter/pages/AchievementsPage"));
const ChapterAnnouncementsPage = lazy(() => import("../features/chapter/pages/AnnouncementsPage"));
const MeetingsPage = lazy(() => import("../features/chapter/pages/MeetingsPage"));
const CensusPage = lazy(() => import("../features/chapter/pages/CensusPage"));
const ChapterDuesPage = lazy(() => import("../features/chapter/pages/DuesPage"));
const ChurchChaptersPage = lazy(() => import("../features/chapter/pages/ChurchChaptersPage"));
const ChapterRankingPage = lazy(() => import("../features/chapter/pages/RankingPage"));
const ChangePasswordPage = lazy(() => import("../features/chapter/pages/ChangePasswordPage"));
const MemberHomePage = lazy(
  () => import("../features/member/pages/MemberHomePage"),
);

/** Old member page links open the member drawer on Members. */
function MemberDetailRedirect() {
  const { id } = useParams();
  return <Navigate to={`/chapter/members?member=${id}`} replace />;
}

/** Old "register for program" links open the registration drawer on Programs. */
function ProgramRegisterRedirect() {
  const { id } = useParams();
  return <Navigate to={`/chapter/programs?register=${id ?? ""}`} replace />;
}

/** Chapters now live on Churches & Chapters; keep old links (and their ?tab=requests) working. */
function AdminChaptersRedirect() {
  const [params] = useSearchParams();
  const tab = params.get("tab") === "requests" ? "requests" : "chapters";
  return <Navigate to={`/admin/chapter?tab=${tab}`} replace />;
}

/** Page that only opens when its feature is on; otherwise back to the area dashboard. */
const adminPage = (feature: FeatureKey, page: ReactNode) => (
  <FeatureRoute feature={feature} fallback="/admin">
    {page}
  </FeatureRoute>
);
const chapterPage = (feature: FeatureKey, page: ReactNode) => (
  <FeatureRoute feature={feature} fallback="/chapter">
    {page}
  </FeatureRoute>
);

/** Root layout. Lets HeroUI/React Aria links and menu items navigate client-side. */
function AppRoot() {
  const navigate = useNavigate();
  return (
    <AriaRouterProvider navigate={navigate} useHref={useHref}>
      <Outlet />
      <SessionExpiredModal />
    </AriaRouterProvider>
  );
}

export const router = createBrowserRouter([
  {
    element: <AppRoot />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        path: "/login",
        element: (
          <GuestGuard>
            <LoginPage />
          </GuestGuard>
        ),
      },
      {
        path: "/admin",
        element: <AdminLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: "executive", element: adminPage("admin.executives", <ExecutivePage />) },
          { path: "office", element: adminPage("admin.offices", <OfficePage />) },
          { path: "chapter", element: adminPage("admin.churches", <ChapterPage />) },
          { path: "ranks", element: adminPage("admin.ranks", <RankPage />) },
          { path: "recruitment", element: adminPage("admin.recruitment", <RecruitmentPage />) },
          { path: "chapters", element: <AdminChaptersRedirect /> },
          { path: "achievements", element: adminPage("admin.achievements", <AchievementsAdminPage />) },
          { path: "members", element: adminPage("admin.members", <MembersPage />) },
          { path: "dues", element: adminPage("admin.dues", <AdminDuesPage />) },
          { path: "transfers", element: <Navigate to="/admin/members?transfers=1" replace /> },
          { path: "announcements", element: adminPage("admin.announcements", <AdminAnnouncementsPage />) },
          { path: "activity", element: adminPage("admin.activity", <ActivityPage />) },
          { path: "patron", element: adminPage("admin.patrons", <PatronPage />) },
          { path: "news", element: adminPage("admin.news", <NewsPage />) },
          { path: "event", element: adminPage("admin.events", <EventPage />) },
          { path: "gallery", element: adminPage("admin.gallery", <GalleryPage />) },
          { path: "programs", element: adminPage("admin.programs", <ProgramPage />) },
          { path: "registrations", element: adminPage("admin.registrations", <RegistrationPage />) },
          { path: "administrative", element: adminPage("admin.administrative", <AdministrativePage />) },
          { path: "messages", element: adminPage("admin.messages", <MessagesPage />) },
          { path: "subscribers", element: adminPage("admin.subscribers", <SubscribersPage />) },
          { path: "profile", element: <ProfilePage /> },
          { path: "audit", element: adminPage("admin.audit", <AuditPage />) },
          { path: "settings", element: adminPage("admin.settings", <SettingsPage />) },
          { path: "accounts", element: adminPage("admin.accounts", <AccountsPage />) },
          { path: "ranking", element: adminPage("admin.ranking", <RankingPage />) },
        ],
      },
      {
        path: "/forgot-password",
        element: (
          <GuestGuard>
            <ForgotPasswordPage />
          </GuestGuard>
        ),
      },
      {
        path: "/reset-password",
        element: (
          <GuestGuard>
            <ResetPasswordPage />
          </GuestGuard>
        ),
      },
      // Everyone signs in on /login now; keep old chapter links working.
      { path: "/chapter/login", element: <Navigate to="/login" replace /> },
      { path: "/change-password", element: <FirstPasswordPage /> },
      { path: "/choose", element: <ChooseAreaPage /> },
      {
        path: "/chapter",
        element: <ChapterShell />,
        children: [
          { index: true, element: <ChapterDashboardPage /> },
          { path: "members", element: chapterPage("chapter.members", <ChapterMembersPage />) },
          // Adding, viewing members and registering for programs now happen in drawers.
          // These redirects land on gated pages, so they need no gate of their own.
          { path: "members/add", element: <Navigate to="/chapter/members?add=1" replace /> },
          { path: "members/:id", element: <MemberDetailRedirect /> },
          { path: "officers", element: chapterPage("chapter.officers", <ChapterOfficersPage />) },
          { path: "chapters", element: chapterPage("chapter.chapters", <ChurchChaptersPage />) },
          { path: "programs", element: chapterPage("chapter.programs", <ProgramsPage />) },
          { path: "achievements", element: chapterPage("chapter.achievements", <ChapterAchievementsPage />) },
          { path: "dues", element: chapterPage("chapter.dues", <ChapterDuesPage />) },
          { path: "announcements", element: chapterPage("chapter.announcements", <ChapterAnnouncementsPage />) },
          { path: "meetings", element: chapterPage("chapter.meetings", <MeetingsPage />) },
          { path: "census", element: chapterPage("chapter.census", <CensusPage />) },
          { path: "ranking", element: chapterPage("chapter.ranking", <ChapterRankingPage />) },
          { path: "transfers", element: <Navigate to="/chapter/members?transfers=1" replace /> },
          { path: "programs/:id/register", element: <ProgramRegisterRedirect /> },
          { path: "change-password", element: <ChangePasswordPage /> },
        ],
      },
      {
        path: "/member",
        children: [
          {
            index: true,
            element: <MemberHomePage />,
          },
        ],
      },
      { path: "/", element: <Navigate to="/admin" replace /> },
      { path: "*", element: <Navigate to="/admin" replace /> },
    ],
  },
]);
