import * as XLSX from "xlsx";
import type { RankingRegistration, RankingSession } from "@/types/ranking";

/**
 * Results template for a ranking session: one row per candidate with
 * "Attended" (Yes/No) and "Score" (0–100) to fill in. Uploading it back
 * matches rows on the candidate number; other columns are for reference.
 */

const COLUMNS = {
  number: "Candidate no.",
  name: "Ambassador",
  chapter: "Chapter",
  exam: "Exam rank",
  attended: "Attended (Yes/No)",
  score: "Score (0-100)",
} as const;

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 60);

/** Downloads the template, pre-filled with any results already recorded. */
export function downloadResultsTemplate(session: RankingSession, registrations: RankingRegistration[]) {
  const sheet = XLSX.utils.json_to_sheet(
    registrations.map((r) => ({
      [COLUMNS.number]: r.candidateNumber,
      [COLUMNS.name]: r.member.fullName,
      [COLUMNS.chapter]: r.chapter.name,
      [COLUMNS.exam]: r.examRank.name,
      [COLUMNS.attended]: r.attended === true ? "Yes" : r.attended === false ? "No" : "",
      [COLUMNS.score]: r.score ?? "",
    })),
    { header: Object.values(COLUMNS) },
  );
  sheet["!cols"] = [{ wch: 16 }, { wch: 30 }, { wch: 26 }, { wch: 18 }, { wch: 18 }, { wch: 14 }];

  const guide = XLSX.utils.aoa_to_sheet([
    ["How to fill in the results"],
    [],
    ["Attended", "Yes if he sat the exam, No if he was absent."],
    ["Score", "His total score out of 100. Leave it empty when he was absent."],
    ["Rows", "Don't change the candidate numbers. Rows left empty are skipped and keep what they had."],
  ]);
  guide["!cols"] = [{ wch: 12 }, { wch: 80 }];

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Results");
  XLSX.utils.book_append_sheet(book, guide, "How to fill");
  XLSX.writeFile(book, `${slug(`${session.title} results template`)}.xlsx`);
}

export type ParsedResult = { candidateNumber: string; attended: boolean; score: number | null };
export type ResultIssue = { row: number; candidateNumber: string; message: string };

export interface ParsedResultsFile {
  rows: ParsedResult[];
  issues: ResultIssue[];
  /** Rows with neither attendance nor a score. */
  skipped: number;
}

const YES = new Set(["yes", "y", "true", "1", "present", "p"]);
const NO = new Set(["no", "n", "false", "0", "absent", "a"]);

/** Finds a column by its header, ignoring case and anything after the first word or two. */
function findColumn(headers: string[], ...starts: string[]) {
  return headers.find((h) => starts.some((s) => h.trim().toLowerCase().startsWith(s)));
}

/**
 * Reads a filled-in results template. Rows are checked against the
 * session's candidates; anything wrong is reported with its row number
 * instead of failing the whole file.
 */
export async function parseResultsFile(file: File, candidateNumbers: Set<string>): Promise<ParsedResultsFile> {
  const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet) throw new Error("The file has no sheets.");
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: true });
  const headers = Object.keys(raw[0] ?? {});
  const numberCol = findColumn(headers, "candidate");
  const attendedCol = findColumn(headers, "attended", "attendance");
  const scoreCol = findColumn(headers, "score", "mark");
  if (!numberCol || !attendedCol || !scoreCol) {
    throw new Error("Use the results template: it needs the Candidate no., Attended and Score columns.");
  }

  const rows: ParsedResult[] = [];
  const issues: ResultIssue[] = [];
  const seen = new Set<string>();
  let skipped = 0;

  raw.forEach((line, i) => {
    const row = i + 2; // header is row 1
    const candidateNumber = String(line[numberCol] ?? "").trim().toUpperCase();
    const attendedText = String(line[attendedCol] ?? "").trim().toLowerCase();
    const scoreText = String(line[scoreCol] ?? "").trim();
    if (!candidateNumber && !attendedText && !scoreText) return;
    const issue = (message: string) => issues.push({ row, candidateNumber: candidateNumber || "—", message });

    if (!candidateNumber) return issue("Candidate number is missing");
    if (!candidateNumbers.has(candidateNumber)) return issue("Not a candidate in this session");
    if (seen.has(candidateNumber)) return issue("Listed more than once");
    seen.add(candidateNumber);
    if (!attendedText && !scoreText) {
      skipped += 1;
      return;
    }

    // A score with no attendance means he sat the exam.
    const attended = attendedText ? (YES.has(attendedText) ? true : NO.has(attendedText) ? false : null) : true;
    if (attended === null) return issue(`Attended should be Yes or No, not "${attendedText}"`);
    if (!attended) {
      if (scoreText && Number(scoreText) > 0) return issue("Marked absent but has a score");
      rows.push({ candidateNumber, attended: false, score: null });
      return;
    }
    const score = Number(scoreText);
    if (!scoreText) return issue("Attended but has no score");
    if (!Number.isFinite(score) || score < 0 || score > 100) return issue(`Score should be 0–100, not "${scoreText}"`);
    rows.push({ candidateNumber, attended: true, score: Math.round(score * 100) / 100 });
  });

  return { rows, issues, skipped };
}
