import dayjs from "dayjs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  candidateResult,
  isResultsStage,
  RANKING_PAYMENT_LABELS,
  RANKING_RESULT_LABELS,
  type RankingChapterRow,
  type RankingRegistration,
  type RankingSession,
} from "@/types/ranking";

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

/** Score and result text for a candidate once results entry has started. */
function resultCells(session: RankingSession, r: RankingRegistration) {
  const result = candidateResult(r, session.passMark);
  return {
    score: r.attended === false ? "Absent" : r.score != null ? String(r.score) : "",
    result: result ? `${RANKING_RESULT_LABELS[result]}${session.stage === "results_entry" ? " (provisional)" : ""}` : "",
  };
}

function candidateRows(session: RankingSession, rows: RankingRegistration[]) {
  const withResults = isResultsStage(session.stage);
  return rows.map((r, i) => ({
    "#": i + 1,
    "Candidate no.": r.candidateNumber,
    Ambassador: r.member.fullName,
    "RAN / Member ID": memberNo(r),
    Chapter: r.chapter.name,
    Church: r.church.name,
    "Last rank": r.fromRank.name,
    "Exam rank": r.examRank.name,
    Payment: r.payment ? RANKING_PAYMENT_LABELS[r.payment.status] : "Free",
    Registered: dayjs(r.createdAt).format("YYYY-MM-DD"),
    ...(withResults ? { Score: resultCells(session, r).score, Result: resultCells(session, r).result } : {}),
  }));
}

/** Excel workbook: candidates, plus each chapter's fee totals when given. */
export function exportRankingExcel(
  session: RankingSession,
  rows: RankingRegistration[],
  chapters?: RankingChapterRow[],
  fileLabel?: string,
) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(candidateRows(session, rows)), "Candidates");
  if (chapters?.length && session.fee > 0) {
    const fees = chapters.map((c) => ({
      Chapter: c.chapter.name,
      Church: c.church.name,
      Candidates: c.candidates,
      "Fees (NGN)": c.fees.expected,
      "Confirmed (NGN)": c.fees.confirmed,
      "Awaiting check (NGN)": c.fees.pending,
      "Rejected (NGN)": c.fees.rejected,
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
      isResultsStage(session.stage) && session.passMark != null ? `Pass mark: ${session.passMark}` : null,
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

  const withResults = isResultsStage(session.stage);
  autoTable(doc, {
    startY: 72,
    head: [
      [
        "#",
        "Candidate no.",
        "Ambassador",
        "RAN / Member ID",
        "Chapter",
        "Church",
        "Last rank",
        "Exam rank",
        ...(withResults ? ["Score", "Result"] : []),
      ],
    ],
    body: rows.map((r, i) => [
      i + 1,
      r.candidateNumber,
      r.member.fullName,
      memberNo(r) || "—",
      r.chapter.name,
      r.church.name,
      r.fromRank.name,
      r.examRank.name,
      ...(withResults ? [resultCells(session, r).score || "—", resultCells(session, r).result || "—"] : []),
    ]),
    ...tableStyle,
  });

  if (chapters?.length && session.fee > 0) {
    const lastY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 72;
    autoTable(doc, {
      startY: lastY + 24,
      head: [["Chapter", "Church", "Candidates", "Fees", "Confirmed", "Awaiting check", "Rejected"]],
      body: chapters.map((c) => [
        c.chapter.name,
        c.church.name,
        c.candidates,
        ngn(c.fees.expected),
        ngn(c.fees.confirmed),
        ngn(c.fees.pending),
        ngn(c.fees.rejected),
      ]),
      ...tableStyle,
    });
  }

  doc.save(`${slug(`${session.title} ${fileLabel ?? "candidates"}`)}.pdf`);
}
