export type ExecutiveStatus = "active" | "inactive" | "completed";
export type ChapterStatus = "active" | "inactive";
export type ExecutiveRole = "super_admin" | "admin" | "editor" | "finance" | "viewer";

export interface AdminExecutive {
  id: string;
  name: string;
  email: string;
  phone: string;
  officeId: string;
  officeName: string;
  churchId: string;
  chapterName: string;
  churchName: string;
  rankId?: string | null;
  rankName?: string;
  status: ExecutiveStatus;
  description: string;
  image?: string | null;
  startYear: number;
  endYear?: number | null;
  /** The executive's member record, which places them in a chapter of their church. */
  member: {
    id: string;
    fullName: string;
    memberNumber: string | null;
    ranNumber: string | null;
    /** True for the executive member record created for them; false for a linked ambassador/counsellor. */
    isOwnRecord: boolean;
    memberType: string;
    status: string;
    chapter: { id: string; name: string } | null;
  } | null;
}

export interface AdminOffice {
  id: string;
  name: string;
  description: string;
}

export interface AdminRank {
  id: string;
  name: string;
  description: string;
  category: string;
  image?: string | null;
  /** Position in the rank ladder (1 = lowest). Null for ranks not yet ordered. */
  order: number | null;
  /** Oldest normal age for this rank (soft warning only). Null = no limit. */
  maxAge: number | null;
}

export interface RankFormPayload {
  name: string;
  description: string;
  category: string;
  image?: string | null;
  order?: number;
  maxAge?: number | null;
}

export interface AdminChapter {
  id: string;
  name: string;
  chapter: string;
  address?: string;
  counsellor?: string;
  status: ChapterStatus;
  image?: string | null;
}

export type PatronStatus = "active" | "inactive";

export interface AdminPatron {
  id: string;
  name: string;
  role: string;
  quote: string;
  description?: string | null;
  image?: string | null;
  status: PatronStatus;
  sortOrder: number;
}

export interface ExecutiveFormPayload {
  name: string;
  email?: string;
  phone: string;
  office_id: string;
  church_id: string;
  rank_id?: string | null;
  start_year: number;
  end_year?: number | null;
  status: ExecutiveStatus;
  description: string;
  image?: string | null;
  title?: string;
  /** Existing member record to link. Empty → the API creates one for them. */
  member_id?: string | null;
  /** Chapter for the created member record. Empty → the church's default chapter. */
  chapter_id?: string | null;
}

export interface OfficeFormPayload {
  name: string;
  description: string;
}

export interface ChapterFormPayload {
  name: string;
  chapter: string;
  address?: string;
  counsellor?: string;
  status: ChapterStatus;
  image?: string | null;
}

export interface PatronFormPayload {
  name: string;
  role: string;
  quote: string;
  description?: string | null;
  image?: string | null;
  status: PatronStatus;
  sort_order?: number;
}

export const EXECUTIVE_STATUSES: ExecutiveStatus[] = [
  "active",
  "inactive",
  "completed",
];

export const CHAPTER_STATUSES: ChapterStatus[] = ["active", "inactive"];

export const PATRON_STATUSES: PatronStatus[] = ["active", "inactive"];

export type NewsStatus = "draft" | "published";
export type EventStatus = "open" | "completed" | "cancelled";
export type GalleryStatus = "active" | "inactive";
export type GalleryType = "photo" | "video";

export interface AdminNews {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  content: string;
  image?: string | null;
  author?: string | null;
  readTime: number;
  status: NewsStatus;
  date: string;
}

export interface AdminEvent {
  id: string;
  title: string;
  category: string;
  date: string;
  endDate?: string | null;
  venue: string;
  description: string;
  image?: string | null;
  status: EventStatus;
  isPast: boolean;
  /** Linked registration program; public Register Now goes to /registration/[slug]. */
  registrationProgramId?: string | null;
  registrationProgramSlug?: string | null;
  registrationProgramTitle?: string | null;
}

export interface AdminGalleryItem {
  id: string;
  title: string;
  alt: string;
  url: string;
  type: GalleryType;
  category: string;
  status: GalleryStatus;
  sortOrder: number;
}

export interface AdminAuditEntry {
  id: string;
  action: "created" | "updated" | "deleted";
  entityType: string;
  entityId?: string | null;
  entityTitle: string;
  actorName: string;
  detail?: string | null;
  timestamp: string;
}

export interface NewsFormPayload {
  title: string;
  slug?: string;
  category: string;
  excerpt: string;
  content?: string;
  image?: string | null;
  author?: string | null;
  read_time?: number;
  status?: NewsStatus;
}

export interface EventFormPayload {
  title: string;
  category: string;
  date: string;
  endDate?: string | null;
  venue: string;
  description: string;
  image?: string | null;
  status?: EventStatus;
  registrationProgramId?: string | null;
}

export interface GalleryFormPayload {
  title: string;
  alt?: string;
  url: string;
  type?: GalleryType;
  category?: string;
  status?: GalleryStatus;
  sort_order?: number;
}

export const NEWS_STATUSES: NewsStatus[] = ["draft", "published"];
export const EVENT_STATUSES: EventStatus[] = ["open", "completed", "cancelled"];
export const GALLERY_STATUSES: GalleryStatus[] = ["active", "inactive"];
export const GALLERY_TYPES: GalleryType[] = ["photo", "video"];

export const NEWS_CATEGORIES = [
  "Programs",
  "Press Release",
  "Announcements",
  "Leadership",
  "Events",
  "Featured",
  "Report",
  "Upcoming",
  "Drill & Discipline",
] as const;

/**
 * Gallery categories. The public media page filters by these, and its links
 * use the slugged form (e.g. "Community Mission" → `/media?category=community-mission`).
 */
export const GALLERY_CATEGORIES = [
  "General",
  "Parade",
  "Sport",
  "Community Mission",
  "Ceremony",
  "Leadership",
] as const;

export const EVENT_CATEGORIES = [
  "Golden Ambassador",
  "Training",
  "Ceremony",
  "Sports",
  "Outreach",
  "Conference",
] as const;

export interface AdminMessage {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone?: string | null;
  subject: string;
  message: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface ContactFormPayload {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}

export type RegistrationMode = "single" | "bulk" | "both";
export type RegistrationType = "single" | "bulk";
export type RegistrationStatus = "pending" | "verified" | "rejected";

export interface ProgramBankDetails {
  bankName: string;
  accountName: string;
  accountNumber: string;
}

export interface AdminProgram {
  id: string;
  title: string;
  slug: string;
  programCode?: string | null;
  category: string;
  description?: string | null;
  flyerImageUrl?: string | null;
  amount: number;
  bankDetails: ProgramBankDetails;
  registrationMode: RegistrationMode;
  registrationDeadline?: string | null;
  isActive: boolean;
  termsAndConditions?: string | null;
  createdAt: string;
}

export interface ProgramFormPayload {
  title: string;
  slug?: string;
  programCode?: string | null;
  category: string;
  description?: string | null;
  flyerImageUrl?: string | null;
  amount: number;
  /** Legacy: payments now go to the association account set in Settings. */
  bankDetails?: ProgramBankDetails;
  registrationMode: RegistrationMode;
  registrationDeadline?: string | null;
  isActive?: boolean;
  termsAndConditions?: string | null;
}

export interface AdminRegistrationEntry {
  name: string;
  rankId: string;
  rankName: string;
  churchId: string;
  churchName: string;
  churchChapter?: string;
  registrationCode?: string;
  /** Chapter portal registrations only: member status of this person. */
  membership?: "member" | "pending" | "non_member" | null;
}

export interface ProgramParticipantRow {
  id: string;
  registrationId: string;
  participantName: string;
  registrationCode?: string;
  rankName: string;
  churchName: string;
  churchChapter?: string;
  registrantName: string;
  registrantPhone: string;
  status: RegistrationStatus;
  submittedAt: string;
  registrationType: RegistrationType;
}

export interface AdminRegistrationProgramRef {
  id: string;
  title: string;
  slug: string;
  category: string;
  amount?: number;
  isActive?: boolean;
}

export interface AdminRegistration {
  id: string;
  programId: string;
  program: AdminRegistrationProgramRef | null;
  registrantName: string;
  registrantPhone: string;
  proofOfPaymentUrl: string;
  registrationType: RegistrationType;
  entries: AdminRegistrationEntry[];
  status: RegistrationStatus;
  adminNote?: string | null;
  createdAt: string;
}

export interface RegistrationStatusPayload {
  status: "verified" | "rejected";
  adminNote?: string | null;
}

export interface RegistrationListParams {
  programId?: string;
  category?: string;
  status?: RegistrationStatus;
  page?: number;
  limit?: number;
}

export interface RegistrationListResult {
  items: AdminRegistration[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const REGISTRATION_MODES: RegistrationMode[] = ["single", "bulk", "both"];
export const REGISTRATION_TYPES: RegistrationType[] = ["single", "bulk"];
export const REGISTRATION_STATUSES: RegistrationStatus[] = [
  "pending",
  "verified",
  "rejected",
];

export const REGISTRATION_MODE_LABELS: Record<RegistrationMode, string> = {
  single: "Single only",
  bulk: "Bulk only",
  both: "Both",
};

/** The association's single bank account for all payments. */
export type PaymentAccount = ProgramBankDetails;
