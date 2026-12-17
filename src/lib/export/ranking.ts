import dayjs from "dayjs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { BILL_STATUS_LABELS } from "@/types/finance";
import type { RankingChapterRow, RankingRegistration, RankingSession } from "@/types/ranking";

/** Plain-text naira for the PDF (the ₦ sign isn't in jsPDF's built-in fonts). */
const ngn = (n: number) => `NGN ${n.toLocaleString("en-NG")}`;
const memberNo = (r: RankingRegistration) => r.member.ranNumber || r.member.memberId || "";
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 60);

function candidateRows(rows: RankingRegistration[]) {
  return rows.map((r, i) => ({
    "#": i + 1,
    "Candidate no.": r.candidateNumber,
    Ambassador: r.member.fullName,
    "RAN / Member ID": memberNo(r),
    Chapter: r.chapter.name,
    Church: r.church.name,
    "Last rank": r.fromRank.name,
    "Exam rank": r.examRank.name,
    Registered: dayjs(r.createdAt).format("YYYY-MM-DD"),
  }));
}

/** Excel workbook: candidates, plus each chapter's fee bill when given. */
export function exportRankingExcel(
  session: RankingSession,
  rows: RankingRegistration[],
  chapters?: RankingChapterRow[],
  fileLabel?: string,
) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(candidateRows(rows)), "Candidates");
  if (chapters?.length) {
    const fees = chapters.map((c) => ({
      Chapter: c.chapter.name,
      Church: c.church.name,
      Candidates: c.candidates,
      "Fee (NGN)": c.bill?.amountDue ?? 0,
      "Paid (NGN)": c.bill?.amountPaid ?? 0,
      "Balance (NGN)": c.bill?.balance ?? 0,
      Status: c.bill ? BILL_STATUS_LABELS[c.bill.status] : session.fee > 0 ? "No bill" : "Free",
    }));
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(fees), "Chapters & fees");
  }
  XLSX.writeFile(book, `${slug(`${session.title} ${fileLabel ?? "candidates"}`)}.xlsx`);
}

/** PDF candidate list (landscape), with the chapter fee table when given. */
export function exportRankingPdf(
  session: RankingSession,
  rows: RankingRegistration[],
  chapters?: RankingChapterRow[],
  fileLabel?: string,
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const margin = 36;
  doc.setFontSize(16);
  doc.text(`${session.title}${fileLabel ? ` · ${fileLabel}` : ""}`, margin, 40);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(
    [
      `Candidates: ${rows.length}`,
      session.examDate ? `Exam: ${dayjs(session.examDate).format("MMM D, YYYY")}` : null,
      session.venue ? `Venue: ${session.venue}` : null,
      `Exported: ${dayjs().format("MMM D, YYYY h:mm A")}`,
    ]
      .filter(Boolean)
      .join("  ·  "),
    margin,
    58,
  );
  doc.setTextColor(20);

  const tableStyle = {
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [27, 36, 82] as [number, number, number], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
    margin: { left: margin, right: margin },
  };

  autoTable(doc, {
    startY: 72,
    head: [["#", "Candidate no.", "Ambassador", "RAN / Member ID", "Chapter", "Church", "Last rank", "Exam rank"]],
    body: rows.map((r, i) => [
      i + 1,
      r.candidateNumber,
      r.member.fullName,
      memberNo(r) || "—",
      r.chapter.name,
      r.church.name,
      r.fromRank.name,
      r.examRank.name,
    ]),
    ...tableStyle,
  });

  if (chapters?.length) {
    const lastY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 72;
    autoTable(doc, {
      startY: lastY + 24,
      head: [["Chapter", "Church", "Candidates", "Fee", "Paid", "Balance", "Status"]],
      body: chapters.map((c) => [
        c.chapter.name,
        c.church.name,
        c.candidates,
        ngn(c.bill?.amountDue ?? 0),
        ngn(c.bill?.amountPaid ?? 0),
        ngn(c.bill?.balance ?? 0),
        c.bill ? BILL_STATUS_LABELS[c.bill.status] : session.fee > 0 ? "No bill" : "Free",
      ]),
      ...tableStyle,
    });
  }

  doc.save(`${slug(`${session.title} ${fileLabel ?? "candidates"}`)}.pdf`);
}
