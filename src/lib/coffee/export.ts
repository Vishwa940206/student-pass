import "server-only";
import ExcelJS from "exceljs";

export type Cell = string | number | null | undefined;
export interface Sheet { name: string; headers: string[]; rows: Cell[][]; money?: number[] } // money = column indexes in LKR

const esc = (v: Cell) => {
  if (v == null) return "";
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // no spreadsheet formulas from data
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function csv(sheet: Sheet, fileName: string) {
  const body = [sheet.headers, ...sheet.rows].map((r) => r.map(esc).join(",")).join("\r\n");
  return new Response("\uFEFF" + body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${fileName}.csv"`, "cache-control": "no-store" } });
}

export async function xlsx(sheet: Sheet, fileName: string) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Student Pass";
  const ws = wb.addWorksheet(sheet.name.slice(0, 31));
  ws.addRow(sheet.headers).font = { bold: true };
  sheet.rows.forEach((r) => ws.addRow(r.map((v) => (typeof v === "string" && /^[=+\-@]/.test(v) ? `'${v}` : v ?? null))));
  sheet.headers.forEach((h, i) => {
    const col = ws.getColumn(i + 1);
    col.width = Math.min(40, Math.max(10, h.length + 2, ...sheet.rows.slice(0, 200).map((r) => String(r[i] ?? "").length + 2)));
    if (sheet.money?.includes(i)) col.numFmt = "#,##0.00";
  });
  ws.views = [{ state: "frozen", ySplit: 1 }];
  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf as ArrayBuffer), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="${fileName}.xlsx"`, "cache-control": "no-store" } });
}

export const lkr = (cents: number) => Math.round(cents) / 100;
