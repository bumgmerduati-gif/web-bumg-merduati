/**
 * Ekspor data ke Excel (.xlsx) dan PDF.
 *
 * Library dimuat dinamis (dynamic import) supaya bundel halaman publik tidak
 * membengkak dan `xlsx`/`jspdf` hanya diunduh saat tombol ekspor diklik.
 */

export type ExportCell = string | number | boolean | null | undefined;
export type ExportRow = Record<string, ExportCell>;

function ensureExt(name: string, ext: string): string {
  const clean = (name || "ekspor").replace(/[\\/:*?"<>|]+/g, "-").trim() || "ekspor";
  return clean.toLowerCase().endsWith(`.${ext}`) ? clean : `${clean}.${ext}`;
}

/** Unduhan file teks (dipakai juga untuk CSV). */
export function downloadTextFile(content: string, filename: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob(["\uFEFF" + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Ekspor daftar objek (kunci = judul kolom) ke workbook Excel. */
export async function exportToExcel(rows: ExportRow[], filename: string, sheetName = "Data") {
  if (!rows.length) throw new Error("Tidak ada data untuk diekspor.");
  const XLSX = await import("xlsx");
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, (sheetName || "Data").slice(0, 31));
  XLSX.writeFile(workbook, ensureExt(filename, "xlsx"));
}

export interface PdfExportOptions {
  title: string;
  subtitle?: string;
  /** Judul kolom tabel. */
  columns: string[];
  /** Baris tabel; panjang tiap baris harus sama dengan `columns`. */
  rows: (string | number)[][];
  filename: string;
  orientation?: "portrait" | "landscape";
}

/** Ekspor tabel ke PDF A4 dengan header berwarna dan nomor halaman. */
export async function exportToPdf({
  title,
  subtitle,
  columns,
  rows,
  filename,
  orientation = "landscape",
}: PdfExportOptions) {
  if (!rows.length) throw new Error("Tidak ada data untuk diekspor.");
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;

  const doc = new jsPDF({ orientation, unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(22, 59, 104);
  doc.text(title, 40, 40);

  let startY = 58;
  if (subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(110, 118, 130);
    doc.text(subtitle, 40, 56);
    startY = 72;
  }

  autoTable(doc, {
    head: [columns],
    body: rows,
    startY,
    margin: { left: 40, right: 40 },
    styles: { fontSize: 8, cellPadding: 4, overflow: "linebreak" },
    headStyles: { fillColor: [29, 78, 137], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [245, 247, 250] },
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(150, 155, 165);
    doc.text(
      `BUMG Taman Siswa Merduati · ${i} / ${pageCount}`,
      pageWidth - 180,
      doc.internal.pageSize.getHeight() - 22
    );
  }

  doc.save(ensureExt(filename, "pdf"));
}
