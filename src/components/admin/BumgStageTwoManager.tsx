"use client";

/**
 * Tahap 2 — Unit Usaha, Keuangan, dan Aset.
 *
 * Perbaikan dari versi awal:
 * - transaksi bisa dicatat per unit (`scope = UNIT`) atau BUMG, bukan selalu BUMG;
 * - kategori transaksi dipakai (sebelumnya tabel kategori tidak tersentuh);
 * - tanggal & bukti transaksi bisa diisi;
 * - unit usaha punya penanggung jawab, modal awal, dan bisa diedit;
 * - aset menyimpan tahun, nilai, lokasi, kondisi, penanggung jawab, dan foto;
 * - rekapitulasi bulanan + ekspor CSV;
 * - setiap mutasi tercatat di audit log.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabaseClient";
import { uploadMedia } from "@/lib/uploadMedia";
import { logAudit } from "@/lib/audit";
import { downloadTextFile, exportToExcel, exportToPdf } from "@/lib/exportData";
import Barcode from "@/components/Barcode";
import AssetLabel from "@/components/AssetLabel";
import { nextInventoryCode, normalizeInventoryCode } from "@/lib/inventoryCode";

export type StageTwoSection = "units" | "finance" | "assets";

interface Unit {
  id: number;
  code: string;
  name: string;
  type?: string | null;
  manager_name?: string | null;
  phone?: string | null;
  initial_capital?: number | string | null;
  status?: string | null;
  is_active?: boolean | null;
  icon_url?: string | null;
}

interface Category {
  id: number;
  name: string;
  type: "income" | "expense";
}

interface Transaction {
  id: number;
  unit_id?: number | null;
  scope?: string | null;
  category_id?: number | null;
  type: "income" | "expense";
  transaction_date: string;
  description?: string | null;
  amount: number | string;
  proof_url?: string | null;
}

interface Asset {
  id: number;
  inventory_code: string;
  name: string;
  category: string;
  unit_id?: number | null;
  purchase_year?: number | null;
  purchase_value?: number | string | null;
  location?: string | null;
  condition?: string | null;
  responsible_person?: string | null;
  photo_url?: string | null;
  is_active?: boolean | null;
}

const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Kode unit dibuat otomatis dengan format `UNI-TAHUN-NNN`.
 * NNN diambil dari urutan tertinggi pada kode sejenis yang sudah tersimpan,
 * sehingga tidak tabrakan (`code` unique di DB) meski unit lama dihapus.
 */
const UNIT_CODE_RE = /^UNI-(\d{4})-(\d+)$/;

function nextUnitCode(existing: { code?: string | null }[]): string {
  const year = new Date().getFullYear();
  let max = 0;
  for (const u of existing) {
    const m = UNIT_CODE_RE.exec((u.code || "").trim().toUpperCase());
    if (m && Number(m[1]) === year) max = Math.max(max, Number(m[2]));
  }
  return `UNI-${year}-${String(max + 1).padStart(3, "0")}`;
}

const EMPTY_UNIT = {
  code: "",
  name: "",
  manager_name: "",
  phone: "",
  initial_capital: "",
  status: "Aktif",
};

const EMPTY_TX = {
  scope: "BUMG",
  unit_id: "",
  category_id: "",
  type: "income" as "income" | "expense",
  transaction_date: today(),
  description: "",
  amount: "",
};

const EMPTY_ASSET = {
  inventory_code: "",
  name: "",
  category: "Peralatan",
  unit_id: "",
  purchase_year: "",
  purchase_value: "",
  location: "",
  condition: "Baik",
  responsible_person: "",
};

const inputClass =
  "mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal focus:border-[#1565C0] focus:outline-none";
const labelClass = "block text-xs font-bold text-slate-600";
const primaryBtn =
  "w-full rounded-xl bg-[#1565C0] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60";

export default function BumgStageTwoManager({ section }: { section: StageTwoSection }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [units, setUnits] = useState<Unit[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);

  const [unitForm, setUnitForm] = useState(EMPTY_UNIT);
  const [unitIcon, setUnitIcon] = useState<File | null>(null);
  const [editingUnit, setEditingUnit] = useState<number | null>(null);
  const [txForm, setTxForm] = useState(EMPTY_TX);
  const [txProof, setTxProof] = useState<File | null>(null);
  const [editingTx, setEditingTx] = useState<number | null>(null);
  const [assetForm, setAssetForm] = useState(EMPTY_ASSET);
  const [assetPhoto, setAssetPhoto] = useState<File | null>(null);
  const [editingAsset, setEditingAsset] = useState<number | null>(null);
  /** Kode yang diketik/dipindai pada kotak "Pindai barcode". */
  const [scan, setScan] = useState("");
  const [selectedAssetId, setSelectedAssetId] = useState<number | null>(null);
  /** Aset yang labelnya sedang disiapkan untuk dicetak. */
  const [printAssets, setPrintAssets] = useState<Asset[]>([]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [u, c, t, a] = await Promise.all([
      supabase.from("business_units").select("*").order("name"),
      supabase.from("financial_categories").select("*").order("type").order("name"),
      supabase.from("financial_transactions").select("*").order("transaction_date", { ascending: false }).limit(300),
      supabase.from("assets").select("*").order("created_at", { ascending: false }).limit(300),
    ]);
    if (u.data) setUnits(u.data as Unit[]);
    if (c.data) setCategories(c.data as Category[]);
    if (t.data) setTransactions(t.data as Transaction[]);
    if (a.data) setAssets(a.data as Asset[]);
    const firstError = u.error || c.error || t.error || a.error;
    if (firstError) setMessage(`Gagal memuat data: ${firstError.message}`);
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData, section]);

  // ===== KODE UNIT OTOMATIS =====
  // `code` form bisa kosong (baru dibuat / dibatalkan) — nilai yang tampil
  // diturunkan langsung dari saran terbaru, jadi selalu segar tanpa effect.
  const suggestedUnitCode = useMemo(() => nextUnitCode(units), [units]);
  const unitCodeValue = unitForm.code || suggestedUnitCode;

  // ===== KODE INVENTARIS OTOMATIS =====
  // Sama seperti kode unit: form menyimpan string kosong sampai admin mengubah,
  // sedangkan nilai tampil diturunkan dari aset yang sudah ada. Jadi kode
  // berikutnya selalu segar tanpa perlu effect/klik "Auto".
  const suggestedAssetCode = useMemo(() => nextInventoryCode(assets), [assets]);
  const assetCodeValue = assetForm.inventory_code || suggestedAssetCode;

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) ?? null,
    [assets, selectedAssetId]
  );

  // Kotak pindai merangkap pencarian: scanner mengirim kode + Enter.
  const scanTerm = scan.trim().toLowerCase();
  const visibleAssets = useMemo(() => {
    if (!scanTerm) return assets;
    return assets.filter((a) =>
      [a.inventory_code, a.name, a.location, a.responsible_person, a.category]
        .some((field) => (field || "").toLowerCase().includes(scanTerm))
    );
  }, [assets, scanTerm]);

  const unitNameOf = useCallback(
    (asset: Asset) => units.find((u) => u.id === asset.unit_id)?.name || "BUMG",
    [units]
  );

  function printLabels(targets: Asset[]) {
    if (!targets.length) return setMessage("Belum ada aset untuk dicetak.");
    // Array baru setiap kali: klik ulang tetap membuka dialog cetak meski isinya
    // sama (React tidak bail-out pada referensi yang berbeda).
    setPrintAssets([...targets]);
  }

  useEffect(() => {
    if (printAssets.length === 0) return;
    const timer = window.setTimeout(() => window.print(), 150);
    const done = () => setPrintAssets([]);
    window.addEventListener("afterprint", done);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", done);
    };
  }, [printAssets]);

  const notice = message ? (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{message}</div>
  ) : null;

  // ===== UNIT USAHA =====
  async function saveUnit(e: React.FormEvent) {
    e.preventDefault();
    if (!unitCodeValue.trim() || !unitForm.name.trim()) return setMessage("Kode dan nama unit wajib diisi.");
    setLoading(true);
    let iconUrl: string | undefined;
    if (unitIcon) {
      try {
        iconUrl = await uploadMedia(unitIcon, "media");
      } catch (err) {
        setMessage(`Gagal upload simbol: ${err instanceof Error ? err.message : "kesalahan tidak diketahui"}`);
        setLoading(false);
        return;
      }
    }
    const payload = {
      code: unitCodeValue.trim().toUpperCase(),
      name: unitForm.name.trim(),
      manager_name: unitForm.manager_name.trim() || null,
      phone: unitForm.phone.trim() || null,
      initial_capital: Number(unitForm.initial_capital || 0),
      status: unitForm.status,
      is_active: unitForm.status !== "Nonaktif",
      type: "Usaha",
      ...(iconUrl ? { icon_url: iconUrl } : {}),
    };
    const { error } = editingUnit
      ? await supabase.from("business_units").update(payload).eq("id", editingUnit)
      : await supabase.from("business_units").insert({ ...payload });
    if (error) {
      // 23505 = unique violation (kolom code). Kode otomatis jarang kena,
      // biasanya karena admin mengisi kode manual yang sudah dipakai.
      setMessage(
        error.code === "23505"
          ? `Kode unit "${payload.code}" sudah dipakai unit lain. Ganti kode atau tekan Auto untuk kode berikutnya.`
          : `Gagal menyimpan unit: ${error.message}`
      );
    } else {
      await logAudit({
        action: editingUnit ? "update" : "create",
        entity: "business_units",
        entityId: editingUnit,
        summary: `Unit usaha ${payload.code} — ${payload.name}`,
      });
      setMessage(editingUnit ? "Unit usaha diperbarui." : "Unit usaha ditambahkan.");
      setUnitForm(EMPTY_UNIT);
      setEditingUnit(null);
      await fetchData();
    }
    setLoading(false);
  }

  function editUnit(u: Unit) {
    setEditingUnit(u.id);
    setUnitForm({
      code: u.code,
      name: u.name,
      manager_name: u.manager_name || "",
      phone: u.phone || "",
      initial_capital: String(u.initial_capital ?? ""),
      status: u.status || "Aktif",
    });
    setUnitIcon(null);
    setMessage("");
  }

  async function removeRow(table: "business_units" | "financial_transactions" | "assets", id: number, label: string) {
    if (!confirm(`Hapus ${label}?`)) return;
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) setMessage(`Gagal menghapus: ${error.message}`);
    else {
      await logAudit({ action: "delete", entity: table, entityId: id, summary: `Hapus ${label}` });
      setMessage("Data dihapus.");
    }
    await fetchData();
  }

  // ===== KEUANGAN =====
  async function saveTransaction(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(txForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) return setMessage("Jumlah transaksi harus lebih dari nol.");
    if (txForm.scope === "UNIT" && !txForm.unit_id) return setMessage("Pilih unit usaha untuk transaksi berscope UNIT.");
    setLoading(true);
    try {
      const proofUrl = txProof ? await uploadMedia(txProof, "media") : undefined;
      const payload = {
        scope: txForm.scope,
        unit_id: txForm.scope === "UNIT" ? Number(txForm.unit_id) : null,
        category_id: txForm.category_id ? Number(txForm.category_id) : null,
        type: txForm.type,
        transaction_date: txForm.transaction_date,
        description: txForm.description.trim() || null,
        amount,
        ...(proofUrl ? { proof_url: proofUrl } : {}),
      };
      const { error } = editingTx
        ? await supabase.from("financial_transactions").update(payload).eq("id", editingTx)
        : await supabase.from("financial_transactions").insert({ ...payload });
      if (error) throw error;
      await logAudit({
        action: editingTx ? "update" : "create",
        entity: "financial_transactions",
        entityId: editingTx,
        summary: `${payload.type === "income" ? "Kas masuk" : "Kas keluar"} ${rupiah(amount)} (${payload.scope})`,
      });
      setMessage(editingTx ? "Transaksi diperbarui." : "Transaksi dicatat.");
      setTxForm({ ...EMPTY_TX, transaction_date: today() });
      setTxProof(null);
      setEditingTx(null);
      await fetchData();
    } catch (err) {
      setMessage(`Gagal menyimpan transaksi: ${err instanceof Error ? err.message : "kesalahan tidak diketahui"}`);
    } finally {
      setLoading(false);
    }
  }

  function editTx(t: Transaction) {
    setEditingTx(t.id);
    setTxForm({
      scope: t.scope || "BUMG",
      unit_id: t.unit_id ? String(t.unit_id) : "",
      category_id: t.category_id ? String(t.category_id) : "",
      type: t.type,
      transaction_date: t.transaction_date || today(),
      description: t.description || "",
      amount: String(t.amount ?? ""),
    });
    setTxProof(null);
    setMessage("");
  }

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of transactions) {
      const amount = Number(t.amount || 0);
      if (t.type === "income") income += amount;
      else expense += amount;
    }
    return { income, expense, balance: income - expense };
  }, [transactions]);

  const monthlyRecap = useMemo(() => {
    const map = new Map<string, { income: number; expense: number }>();
    for (const t of transactions) {
      const key = String(t.transaction_date || "").slice(0, 7);
      if (!key) continue;
      const cur = map.get(key) || { income: 0, expense: 0 };
      const amount = Number(t.amount || 0);
      if (t.type === "income") cur.income += amount;
      else cur.expense += amount;
      map.set(key, cur);
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [transactions]);

  function exportCsv() {
    const header = ["Tanggal", "Jenis", "Lingkup", "Unit", "Kategori", "Deskripsi", "Jumlah"];
    const lines = [header.join(";")];
    for (const t of transactions) {
      const unit = units.find((u) => u.id === t.unit_id);
      const category = categories.find((c) => c.id === t.category_id);
      lines.push(
        [
          t.transaction_date,
          t.type === "income" ? "Kas Masuk" : "Kas Keluar",
          t.scope || "BUMG",
          unit?.name || "-",
          category?.name || "-",
          (t.description || "").replace(/;/g, ","),
          String(t.amount),
        ].join(";")
      );
    }
    downloadTextFile(lines.join("\r\n"), `transaksi-bumg-${today()}.csv`, "text/csv;charset=utf-8");
    void logAudit({ action: "export", entity: "financial_transactions", summary: "Ekspor CSV transaksi" });
  }

  function financeExportRows() {
    return transactions.map((t) => {
      const unit = units.find((u) => u.id === t.unit_id);
      const category = categories.find((c) => c.id === t.category_id);
      return {
        Tanggal: t.transaction_date,
        Jenis: t.type === "income" ? "Kas Masuk" : "Kas Keluar",
        Lingkup: t.scope || "BUMG",
        Unit: unit?.name || "-",
        Kategori: category?.name || "-",
        Deskripsi: t.description || "",
        Jumlah: Number(t.amount || 0),
      };
    });
  }

  async function exportExcel() {
    try {
      await exportToExcel(financeExportRows(), `transaksi-bumg-${today()}`, "Keuangan");
      void logAudit({ action: "export", entity: "financial_transactions", summary: "Ekspor Excel transaksi" });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Gagal mengekspor Excel.");
    }
  }

  async function exportPdf() {
    try {
      const rows = financeExportRows();
      const income = transactions.filter((t) => t.type === "income").reduce((a, t) => a + Number(t.amount || 0), 0);
      const expense = transactions.filter((t) => t.type === "expense").reduce((a, t) => a + Number(t.amount || 0), 0);
      const rupiah = (n: number) =>
        new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
      await exportToPdf({
        title: "Laporan Keuangan BUMG",
        subtitle: `Per ${today()} · Masuk ${rupiah(income)} · Keluar ${rupiah(expense)} · Saldo ${rupiah(income - expense)}`,
        columns: ["Tanggal", "Jenis", "Lingkup", "Unit", "Kategori", "Jumlah"],
        rows: rows.map((r) => [
          String(r.Tanggal),
          String(r.Jenis),
          String(r.Lingkup),
          String(r.Unit),
          String(r.Kategori),
          rupiah(Number(r.Jumlah)),
        ]),
        filename: `transaksi-bumg-${today()}`,
      });
      void logAudit({ action: "export", entity: "financial_transactions", summary: "Ekspor PDF transaksi" });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Gagal mengekspor PDF.");
    }
  }

  // ===== ASET =====
  async function saveAsset(e: React.FormEvent) {
    e.preventDefault();
    const code = normalizeInventoryCode(assetCodeValue);
    if (!code || !assetForm.name.trim()) {
      return setMessage("Kode inventaris dan nama aset wajib diisi.");
    }
    // Barcode hanya bisa mencetak ASCII 32–126 (Code 128 subset B).
    if (!/^[\x20-\x7E]+$/.test(code)) {
      return setMessage("Kode inventaris hanya boleh huruf, angka, dan tanda baca biasa (tanpa aksen).");
    }
    if (assets.some((a) => a.id !== editingAsset && normalizeInventoryCode(a.inventory_code) === code)) {
      return setMessage(`Kode ${code} sudah dipakai aset lain. Gunakan kode usulan atau klik "Auto".`);
    }

    setLoading(true);
    try {
      const photoUrl = assetPhoto ? await uploadMedia(assetPhoto, "media") : undefined;
      const payload = {
        inventory_code: code,
        name: assetForm.name.trim(),
        category: assetForm.category,
        unit_id: assetForm.unit_id ? Number(assetForm.unit_id) : null,
        purchase_year: assetForm.purchase_year ? Number(assetForm.purchase_year) : null,
        purchase_value: Number(assetForm.purchase_value || 0),
        location: assetForm.location.trim() || null,
        condition: assetForm.condition,
        responsible_person: assetForm.responsible_person.trim() || null,
        ...(photoUrl ? { photo_url: photoUrl } : {}),
      };

      let error: { code?: string; message: string } | null = null;
      let savedId: number | null = editingAsset;
      if (editingAsset) {
        const result = await supabase.from("assets").update(payload).eq("id", editingAsset);
        error = result.error;
      } else {
        // `select("id")` agar aset baru langsung bisa dibuka barcodenya.
        const result = await supabase.from("assets").insert(payload).select("id").single();
        error = result.error;
        if (result.data) savedId = (result.data as { id: number }).id;
      }

      if (error) {
        // 23505 = inventory_code sudah dipakai (unique di DB). Bisa terjadi bila
        // ada aset lama di luar 300 baris terakhir yang tidak ikut dimuat.
        if (error.code === "23505") {
          setMessage(`Kode ${code} sudah terdaftar. Klik "Auto" untuk kode berikutnya.`);
          return;
        }
        throw error;
      }

      await logAudit({
        action: editingAsset ? "update" : "create",
        entity: "assets",
        entityId: editingAsset ?? savedId,
        summary: `Aset ${payload.inventory_code} — ${payload.name}`,
      });
      setMessage(
        editingAsset
          ? "Aset diperbarui."
          : `Aset ${payload.inventory_code} didaftarkan. Barcode siap dicetak.`
      );
      setAssetForm(EMPTY_ASSET);
      setAssetPhoto(null);
      setEditingAsset(null);
      await fetchData();
      if (savedId) setSelectedAssetId(savedId);
    } catch (err) {
      // PostgrestError bukan instanceof Error, jadi pesan diambil dari properti
      // `message` agar penyebab kegagalan (RLS, constraint) terlihat.
      const detail =
        err instanceof Error
          ? err.message
          : err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : "kesalahan tidak diketahui";
      setMessage(`Gagal menyimpan aset: ${detail}`);
    } finally {
      setLoading(false);
    }
  }

  /** Scanner mengetik kode lalu Enter → buka aset yang cocok. */
  function handleScanSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = normalizeInventoryCode(scan);
    if (!code) return;
    const found = assets.find((a) => normalizeInventoryCode(a.inventory_code) === code);
    if (found) {
      setSelectedAssetId(found.id);
      setScan("");
      setMessage(`Barcode ${found.inventory_code} — ${found.name}`);
    } else {
      setSelectedAssetId(null);
      setMessage(`Barcode "${code}" tidak terdaftar. Periksa label atau daftarkan aset baru.`);
    }
  }

  function editAsset(a: Asset) {
    setEditingAsset(a.id);
    setAssetForm({
      inventory_code: a.inventory_code,
      name: a.name,
      category: a.category || "Peralatan",
      unit_id: a.unit_id ? String(a.unit_id) : "",
      purchase_year: a.purchase_year ? String(a.purchase_year) : "",
      purchase_value: String(a.purchase_value ?? ""),
      location: a.location || "",
      condition: a.condition || "Baik",
      responsible_person: a.responsible_person || "",
    });
    setAssetPhoto(null);
    setSelectedAssetId(a.id);
    setMessage("");
  }

  /**
   * Ambil nomor berikutnya. Daftar `assets` di layar dibatasi 300 baris
   * terbaru, jadi bila kode bentrok (unique) nomor dihitung ulang dari seluruh
   * kode tahun berjalan di database — bukan dari daftar yang mungkin terpotong.
   */
  async function suggestCode() {
    const year = new Date().getFullYear();
    const { data } = await supabase
      .from("assets")
      .select("inventory_code")
      .like("inventory_code", `AST-${year}-%`)
      .limit(1000);
    const source = (data as { inventory_code: string }[] | null) ?? assets;
    setAssetForm((f) => ({ ...f, inventory_code: nextInventoryCode(source) }));
  }

  // ===== RENDER =====
  if (section === "units") {
    return (
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        {notice}
        <form onSubmit={saveUnit} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold">{editingUnit ? "Edit Unit Usaha" : "Tambah Unit Usaha"}</h3>
          <label className={labelClass}>
            Kode Unit (otomatis)
            <div className="flex gap-2">
              <input
                required
                value={unitCodeValue}
                onChange={(e) => setUnitForm({ ...unitForm, code: e.target.value })}
                placeholder={suggestedUnitCode}
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => setUnitForm((f) => ({ ...f, code: suggestedUnitCode }))}
                className="mt-1 rounded-xl border border-slate-200 px-3 text-xs font-bold text-[#1565C0]"
              >
                Auto
              </button>
            </div>
            <span className="mt-1 block text-[11px] font-normal text-slate-400">
              Format UNI-TAHUN-NNN, sudah terisi otomatis — boleh diubah bila perlu.
            </span>
          </label>
          <label className={labelClass}>Nama Unit<input required value={unitForm.name} onChange={(e) => setUnitForm({ ...unitForm, name: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Penanggung Jawab<input value={unitForm.manager_name} onChange={(e) => setUnitForm({ ...unitForm, manager_name: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Telepon<input value={unitForm.phone} onChange={(e) => setUnitForm({ ...unitForm, phone: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Simbol Unit (opsional)
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setUnitIcon(e.target.files?.[0] ?? null)}
              className="mt-1 w-full text-xs"
            />
            {unitIcon && <p className="text-[10px] text-[#1565C0] mt-1">📎 {unitIcon.name} siap diupload</p>}
          </label>
          <label className={labelClass}>Modal Awal (Rp)<input type="number" min="0" value={unitForm.initial_capital} onChange={(e) => setUnitForm({ ...unitForm, initial_capital: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Status
            <select value={unitForm.status} onChange={(e) => setUnitForm({ ...unitForm, status: e.target.value })} className={inputClass}>
              <option>Aktif</option><option>Nonaktif</option>
            </select>
          </label>
          <button disabled={loading} className={primaryBtn}>{editingUnit ? "Simpan Perubahan" : "Simpan Unit"}</button>
          {editingUnit && (
            <button type="button" onClick={() => { setEditingUnit(null); setUnitForm(EMPTY_UNIT); }} className="w-full rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">
              Batal Edit
            </button>
          )}
        </form>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b px-5 py-4 font-bold">Daftar Unit Usaha</div>
          {units.map((u) => (
            <div key={u.id} className="flex items-center justify-between border-b px-5 py-4">
              <div className="flex items-center gap-3">
                {u.icon_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={u.icon_url} alt={u.name} className="h-8 w-8 rounded-full object-cover" />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-sm" aria-hidden="true">
                    {u.code.charAt(0)}
                  </span>
                )}
                <div>
                  <p className="font-bold">{u.code} · {u.name}</p>
                  <p className="text-xs text-slate-500">
                    {u.status || "Aktif"} · PJ {u.manager_name || "-"} · Modal {rupiah(Number(u.initial_capital || 0))}
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => editUnit(u)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                <button onClick={() => removeRow("business_units", u.id, `unit ${u.name}`)} className="text-xs font-bold text-red-600">Hapus</button>
              </div>
            </div>
          ))}
          {!units.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada unit usaha.</p>}
        </div>
      </div>
    );
  }

  if (section === "finance") {
    return (
      <div className="space-y-4">
        {notice}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5"><p className="text-xs font-bold text-emerald-700">Kas Masuk</p><p className="mt-2 text-2xl font-black text-emerald-800">{rupiah(totals.income)}</p></div>
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5"><p className="text-xs font-bold text-red-700">Kas Keluar</p><p className="mt-2 text-2xl font-black text-red-800">{rupiah(totals.expense)}</p></div>
          <div className="rounded-2xl border border-[#DBEAFE] bg-[#DBEAFE] p-5"><p className="text-xs font-bold text-[#1565C0]">Saldo</p><p className="mt-2 text-2xl font-black text-[#1565C0]">{rupiah(totals.balance)}</p></div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
          <form onSubmit={saveTransaction} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-bold">{editingTx ? "Edit Transaksi" : "Catat Transaksi"}</h3>
            <label className={labelClass}>Jenis
              <select value={txForm.type} onChange={(e) => setTxForm({ ...txForm, type: e.target.value as "income" | "expense" })} className={inputClass}>
                <option value="income">Kas Masuk</option><option value="expense">Kas Keluar</option>
              </select>
            </label>
            <label className={labelClass}>Lingkup
              <select value={txForm.scope} onChange={(e) => setTxForm({ ...txForm, scope: e.target.value })} className={inputClass}>
                <option value="BUMG">BUMG (keseluruhan)</option><option value="UNIT">Unit Usaha</option>
              </select>
            </label>
            {txForm.scope === "UNIT" && (
              <label className={labelClass}>Unit Usaha
                <select required value={txForm.unit_id} onChange={(e) => setTxForm({ ...txForm, unit_id: e.target.value })} className={inputClass}>
                  <option value="">— pilih unit —</option>
                  {units.map((u) => <option key={u.id} value={u.id}>{u.code} · {u.name}</option>)}
                </select>
              </label>
            )}
            <label className={labelClass}>Kategori
              <select value={txForm.category_id} onChange={(e) => setTxForm({ ...txForm, category_id: e.target.value })} className={inputClass}>
                <option value="">— tanpa kategori —</option>
                {categories.filter((c) => c.type === txForm.type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className={labelClass}>Tanggal<input type="date" required value={txForm.transaction_date} onChange={(e) => setTxForm({ ...txForm, transaction_date: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Jumlah (Rp)<input type="number" min="0" required value={txForm.amount} onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Deskripsi<input value={txForm.description} onChange={(e) => setTxForm({ ...txForm, description: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Bukti Transaksi (opsional)
              <input type="file" accept="image/*,application/pdf" onChange={(e) => setTxProof(e.target.files?.[0] ?? null)} className="mt-1 w-full text-xs" />
            </label>
            <button disabled={loading} className={primaryBtn}>{editingTx ? "Simpan Perubahan" : "Simpan Transaksi"}</button>
            {editingTx && (
              <button type="button" onClick={() => { setEditingTx(null); setTxForm({ ...EMPTY_TX, transaction_date: today() }); }} className="w-full rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">Batal Edit</button>
            )}
          </form>

          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b px-5 py-4">
                <span className="font-bold">Riwayat Transaksi</span>
                <div className="flex flex-wrap gap-2">
                  <button onClick={exportCsv} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#1565C0]">CSV</button>
                  <button onClick={exportExcel} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#1565C0]">Excel</button>
                  <button onClick={exportPdf} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#1565C0]">PDF</button>
                </div>
              </div>
              {transactions.map((t) => {
                const unit = units.find((u) => u.id === t.unit_id);
                const category = categories.find((c) => c.id === t.category_id);
                return (
                  <div key={t.id} className="flex items-center justify-between border-b px-5 py-4">
                    <div>
                      <p className="font-bold">{t.description || "Transaksi"}</p>
                      <p className="text-xs text-slate-500">
                        {t.transaction_date} · {t.scope === "UNIT" ? `Unit ${unit?.name || "-"}` : "BUMG"} · {category?.name || "Tanpa kategori"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className={`text-sm font-black ${t.type === "income" ? "text-emerald-700" : "text-red-700"}`}>
                        {t.type === "expense" ? "−" : "+"}{rupiah(Number(t.amount || 0))}
                      </p>
                      {t.proof_url && <a href={t.proof_url} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[#1565C0]">Bukti</a>}
                      <button onClick={() => editTx(t)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                      <button onClick={() => removeRow("financial_transactions", t.id, "transaksi")} className="text-xs font-bold text-red-600">Hapus</button>
                    </div>
                  </div>
                );
              })}
              {!transactions.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada transaksi.</p>}
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b px-5 py-4 font-bold">Rekapitulasi Bulanan</div>
              {monthlyRecap.map(([month, v]) => (
                <div key={month} className="flex items-center justify-between border-b px-5 py-3 text-sm">
                  <span className="font-semibold text-slate-700">{month}</span>
                  <span className="flex gap-4">
                    <span className="text-emerald-700">+{rupiah(v.income)}</span>
                    <span className="text-red-600">−{rupiah(v.expense)}</span>
                    <span className="font-bold text-slate-800">{rupiah(v.income - v.expense)}</span>
                  </span>
                </div>
              ))}
              {!monthlyRecap.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada data bulanan.</p>}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      {notice}
      <form onSubmit={saveAsset} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-bold">{editingAsset ? "Edit Aset" : "Tambah Aset"}</h3>
        <label className={labelClass}>
          Kode Inventaris (otomatis)
          <div className="flex gap-2">
            <input
              required
              value={assetCodeValue}
              onChange={(e) => setAssetForm({ ...assetForm, inventory_code: e.target.value })}
              placeholder={suggestedAssetCode}
              className={`${inputClass} font-mono uppercase`}
              autoComplete="off"
              spellCheck={false}
            />
            <button type="button" onClick={suggestCode} className="mt-1 rounded-xl border border-slate-200 px-3 text-xs font-bold text-[#1565C0]">Auto</button>
          </div>
          <span className="mt-1 block text-[11px] font-normal text-slate-400">
            Format AST-TAHUN-NNN, terisi otomatis dan menjadi isi barcode label aset.
          </span>
        </label>
        <label className={labelClass}>Nama Aset<input required value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} className={inputClass} /></label>
        <label className={labelClass}>Kategori
          <select value={assetForm.category} onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })} className={inputClass}>
            {["Peralatan", "Kendaraan", "Bangunan", "Tanah", "Elektronik", "Inventaris Kantor", "Lainnya"].map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className={labelClass}>Unit Usaha
          <select value={assetForm.unit_id} onChange={(e) => setAssetForm({ ...assetForm, unit_id: e.target.value })} className={inputClass}>
            <option value="">— milik BUMG —</option>
            {units.map((u) => <option key={u.id} value={u.id}>{u.code} · {u.name}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className={labelClass}>Tahun<input type="number" min="1900" max="2100" value={assetForm.purchase_year} onChange={(e) => setAssetForm({ ...assetForm, purchase_year: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Nilai (Rp)<input type="number" min="0" value={assetForm.purchase_value} onChange={(e) => setAssetForm({ ...assetForm, purchase_value: e.target.value })} className={inputClass} /></label>
        </div>
        <label className={labelClass}>Lokasi<input value={assetForm.location} onChange={(e) => setAssetForm({ ...assetForm, location: e.target.value })} className={inputClass} /></label>
        <label className={labelClass}>Kondisi
          <select value={assetForm.condition} onChange={(e) => setAssetForm({ ...assetForm, condition: e.target.value })} className={inputClass}>
            {["Baik", "Rusak Ringan", "Rusak Berat", "Tidak Digunakan"].map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className={labelClass}>Penanggung Jawab<input value={assetForm.responsible_person} onChange={(e) => setAssetForm({ ...assetForm, responsible_person: e.target.value })} className={inputClass} /></label>
        <label className={labelClass}>Foto Aset
          <input type="file" accept="image/*" onChange={(e) => setAssetPhoto(e.target.files?.[0] ?? null)} className="mt-1 w-full text-xs" />
        </label>
        <button disabled={loading} className={primaryBtn}>{editingAsset ? "Simpan Perubahan" : "Simpan Aset"}</button>
        {editingAsset && (
          <button type="button" onClick={() => { setEditingAsset(null); setAssetForm(EMPTY_ASSET); }} className="w-full rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">Batal Edit</button>
        )}
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
          <span className="font-bold">Daftar Aset</span>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500">{assets.length} aset terdaftar</span>
            <button
              type="button"
              onClick={() => printLabels(assets)}
              disabled={!assets.length}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-[#1565C0] disabled:opacity-40"
            >
              Cetak Semua Label
            </button>
          </div>
        </div>

        <form onSubmit={handleScanSubmit} className="border-b bg-slate-50/70 px-5 py-3">
          <label className="block text-xs font-bold text-slate-600">
            Pindai barcode / cari aset
            <input
              value={scan}
              onChange={(e) => setScan(e.target.value)}
              placeholder="AST-2026-001"
              className={`${inputClass} font-mono uppercase`}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <p className="mt-1 text-[11px] font-normal text-slate-400">
            Scanner barcode mengirim Enter otomatis, sehingga aset langsung terbuka. Mengetik juga menyaring daftar.
          </p>
        </form>

        {selectedAsset && (
          <div className="border-b bg-[#1565C0]/5 px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#1565C0]">Hasil pindai</p>
                <p className="text-base font-bold text-slate-900">{selectedAsset.name}</p>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs text-slate-600 sm:grid-cols-3">
                  <div><dt className="text-slate-400">Kode</dt><dd className="font-mono font-bold">{selectedAsset.inventory_code}</dd></div>
                  <div><dt className="text-slate-400">Kategori</dt><dd>{selectedAsset.category}</dd></div>
                  <div><dt className="text-slate-400">Unit</dt><dd>{unitNameOf(selectedAsset)}</dd></div>
                  <div><dt className="text-slate-400">Lokasi</dt><dd>{selectedAsset.location || "—"}</dd></div>
                  <div><dt className="text-slate-400">Kondisi</dt><dd>{selectedAsset.condition || "Baik"}</dd></div>
                  <div><dt className="text-slate-400">Penanggung jawab</dt><dd>{selectedAsset.responsible_person || "—"}</dd></div>
                  <div><dt className="text-slate-400">Tahun</dt><dd>{selectedAsset.purchase_year || "—"}</dd></div>
                  <div><dt className="text-slate-400">Nilai</dt><dd>{rupiah(Number(selectedAsset.purchase_value || 0))}</dd></div>
                </dl>
              </div>
              <div className="flex flex-col items-center gap-2">
                <Barcode
                  value={selectedAsset.inventory_code}
                  height={62}
                  moduleWidth={2}
                  className="rounded bg-white p-1"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => printLabels([selectedAsset])}
                    className="rounded-lg bg-[#1565C0] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Cetak Label
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedAssetId(null)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {visibleAssets.map((a) => {
          const unit = units.find((u) => u.id === a.unit_id);
          const isSelected = a.id === selectedAssetId;
          return (
            <div
              key={a.id}
              className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 ${isSelected ? "bg-[#1565C0]/5" : ""}`}
            >
              <div className="flex items-center gap-3">
                {a.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.photo_url} alt={a.name} className="h-10 w-10 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-lg" aria-hidden="true">📦</span>
                )}
                <div>
                  <p className="font-mono text-xs font-bold text-slate-500">{a.inventory_code}</p>
                  <p className="font-bold">{a.name}</p>
                  <p className="text-xs text-slate-500">
                    {a.category} · {a.condition || "Baik"} · {unit?.name || "BUMG"} · {rupiah(Number(a.purchase_value || 0))}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedAssetId(isSelected ? null : a.id)}
                  className="text-xs font-bold text-[#1565C0]"
                >
                  Barcode
                </button>
                <button type="button" onClick={() => printLabels([a])} className="text-xs font-bold text-[#1565C0]">Label</button>
                <button onClick={() => editAsset(a)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                <button onClick={() => removeRow("assets", a.id, `aset ${a.name}`)} className="text-xs font-bold text-red-600">Hapus</button>
              </div>
            </div>
          );
        })}
        {!assets.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada aset.</p>}
        {assets.length > 0 && !visibleAssets.length && (
          <p className="p-8 text-center text-sm text-slate-500">Tidak ada aset yang cocok dengan “{scan.trim()}”.</p>
        )}
      </div>

      {/* Label siap cetak. Diletakkan di body lewat portal agar dialog cetak
          hanya menampilkan label (lihat CSS .asset-print-area). */}
      {printAssets.length > 0 &&
        createPortal(
          <div className="asset-print-area">
            {printAssets.map((a) => (
              <AssetLabel key={a.id} asset={a} unitName={unitNameOf(a)} />
            ))}
          </div>,
          document.body
        )}
    </div>
  );
}
