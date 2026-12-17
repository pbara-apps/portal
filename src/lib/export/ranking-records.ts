import * as XLSX from "xlsx";
import type { PastRecordInput } from "@/lib/api/ranking";
import type { RankingResult } from "@/types/ranking";

/**
 * Template and import for past ranking records: results of exams held
 * before the portal, kept for reference. One row per candidate; a file can
 * hold several years.
 */

const COLUMNS = ["Year", "Candidate no.", "Name", "Chapter", "Church", "Rank sat for", "Score", "Result"] as const;

export function downloadRecordsTemplate(ranks: string[]) {
  const sheet = XLSX.utils.aoa_to_sheet([
    [...COLUMNS],
    [2019, "", "John Ade", "Grace Chapter", "First Baptist Church, Ikeja", ranks[1] ?? "", 68, "Passed"],
  ]);
  sheet["!cols"] = [{ wch: 8 }, { wch: 14 }, { wch: 28 }, { wch: 24 }, { wch: 30 }, { wch: 18 }, { wch: 8 }, { wch: 10 }];
  const guide = XLSX.utils.aoa_to_sheet([
    ["How to fill in past records"],
    [],
    ["Year", "The year of the exam. Years already in the portal can't be uploaded."],
    ["Name, Rank sat for", "Required. Use the rank names below so each record gets its category."],
    ["Score", "Out of 100. Optional, and left empty for absent candidates."],
    ["Result", "Passed, Failed or Absent."],
    ["Other columns", "Optional. Delete the example row before uploading."],
    [],
    ["Rank names"],
    ...ranks.map((r) => [r]),
  ]);
  guide["!cols"] = [{ wch: 20 }, { wch: 80 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Records");
  XLSX.utils.book_append_sheet(book, guide, "How to fill");
  XLSX.writeFile(book, "past-ranking-records-template.xlsx");
}

export type RecordIssue = { row: number; message: string };

const RESULTS: Record<string, RankingResult> = {
  passed: "passed",
  pass: "passed",
  p: "passed",
  failed: "failed",
  fail: "failed",
  f: "failed",
  absent: "absent",
  a: "absent",
};

const column = (headers: string[], ...starts: string[]) =>
  headers.find((h) => starts.some((s) => h.trim().toLowerCase().startsWith(s)));

/** Reads a filled-in records file; problems come back by row number instead of failing the file. */
export async function parseRecordsFile(file: File) {
  const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet) throw new Error("The file has no sheets.");
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: true });
  const headers = Object.keys(raw[0] ?? {});
  const col = {
    year: column(headers, "year"),
    number: column(headers, "candidate"),
    name: column(headers, "name", "full name"),
    chapter: column(headers, "chapter"),
    church: column(headers, "church"),
    rank: column(headers, "rank"),
    score: column(headers, "score", "mark"),
    result: column(headers, "result"),
  };
  if (!col.year || !col.name || !col.rank || !col.result) {
    throw new Error("Use the past records template: it needs the Year, Name, Rank sat for and Result columns.");
  }

  const rows: PastRecordInput[] = [];
  const issues: RecordIssue[] = [];
  const cell = (line: Record<string, unknown>, key?: string) => (key ? String(line[key] ?? "").trim() : "");
  const thisYear = new Date().getFullYear();

  raw.forEach((line, i) => {
    const row = i + 2;
    const values = Object.values(col).map((key) => cell(line, key));
    if (values.every((v) => v === "")) return;
    const issue = (message: string) => issues.push({ row, message });

    const year = Number(cell(line, col.year));
    const fullName = cell(line, col.name);
    const rank = cell(line, col.rank);
    const resultText = cell(line, col.result).toLowerCase();
    const scoreText = cell(line, col.score);
    const result = RESULTS[resultText];

    if (!Number.isInteger(year) || year < 1950 || year > thisYear) return issue(`Year should be 1950–${thisYear}`);
    if (fullName.length < 2) return issue("Name is missing or too short");
    if (!rank) return issue("Rank sat for is missing");
    if (!result) return issue(`Result should be Passed, Failed or Absent, not "${cell(line, col.result)}"`);
    const score = scoreText === "" ? null : Number(scoreText);
    if (score !== null && (!Number.isFinite(score) || score < 0 || score > 100)) {
      return issue(`Score should be 0–100, not "${scoreText}"`);
    }

    rows.push({
      year,
      candidateNumber: cell(line, col.number) || null,
      fullName,
      chapter: cell(line, col.chapter) || null,
      church: cell(line, col.church) || null,
      rank,
      score: result === "absent" ? null : score,
      result,
    });
  });

  return { rows, issues, years: [...new Set(rows.map((r) => r.year))].sort() };
}
