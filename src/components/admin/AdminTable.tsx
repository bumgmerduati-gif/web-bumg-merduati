"use client";

import React, { useMemo, useState } from "react";
import { downloadTextFile } from "@/lib/exportData";

export function AdminSpinner({ label = "Memuat…", className = "" }: { label?: string; className?: string }) {
  return (
    <div className={`admin-spinner ${className}`} role="status" aria-live="polite">
      <span className="admin-spinner-icon" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function AdminEmptyState({
  title = "Belum ada data",
  description = "Data akan tampil di sini setelah tersedia.",
  icon = "◌",
  action,
}: {
  title?: string;
  description?: string;
  icon?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="admin-empty-state">
      <div className="admin-empty-icon" aria-hidden="true">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export interface AdminTableColumn<T> {
  key: string;
  label: string;
  sortable?: boolean;
  render?: (row: T) => React.ReactNode;
  className?: string;
}

export interface AdminTableProps<T> {
  rows: T[];
  columns: AdminTableColumn<T>[];
  getId: (row: T, index: number) => string | number;
  searchable?: boolean;
  pageSize?: number;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  addLabel?: string;
  onAdd?: () => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void | Promise<void>;
  onExport?: (rows: T[]) => void | Promise<void>;
  renderDetail?: (row: T) => React.ReactNode;
  confirmBeforeDelete?: boolean;
  confirmMessage?: (row: T) => string;
  exportFileName?: string;
}

function valueAt(row: unknown, key: string): unknown {
  if (!row || typeof row !== "object") return "";
  return (row as Record<string, unknown>)[key];
}

function textValue(row: unknown, key: string): string {
  const value = valueAt(row, key);
  if (value == null) return "";
  if (value instanceof Date) return value.toLocaleDateString("id-ID");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function compareValues(a: unknown, b: unknown): number {
  if (a == null && b == null) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "id", { numeric: true, sensitivity: "base" });
}

function csvEscape(value: unknown): string {
  const text = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  return `"${text.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
}

export function AdminTable<T>({
  rows,
  columns,
  getId,
  searchable = true,
  pageSize = 10,
  loading = false,
  emptyTitle = "Belum ada data",
  emptyDescription = "Belum ada data yang perlu ditampilkan.",
  addLabel = "Tambah",
  onAdd,
  onEdit,
  onDelete,
  onExport,
  renderDetail,
  confirmBeforeDelete = true,
  confirmMessage,
  exportFileName = "data-admin",
}: AdminTableProps<T>) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | number | null>(null);

  const filteredRows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) =>
      columns.some((column) => textValue(row, column.key).toLowerCase().includes(needle)) ||
      JSON.stringify(row).toLowerCase().includes(needle)
    );
  }, [rows, columns, query]);

  const sortedRows = useMemo(() => {
    if (!sortKey) return filteredRows;
    const key = sortKey;
    return [...filteredRows].sort((a, b) => {
      const result = compareValues(valueAt(a, key), valueAt(b, key));
      return sortDirection === "asc" ? result : -result;
    });
  }, [filteredRows, sortKey, sortDirection]);

  const pageCount = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleRows = sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const columnCount = columns.length + (renderDetail ? 1 : 0) + (onEdit || onDelete ? 1 : 0);

  function toggleSort(key: string) {
    setPage(1);
    if (sortKey === key) {
      setSortDirection((direction) => (direction === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
  }

  async function remove(row: T) {
    if (confirmBeforeDelete) {
      const message = confirmMessage?.(row) || `Hapus data ini? Tindakan ini tidak bisa dibatalkan.`;
      if (typeof window !== "undefined" && !window.confirm(message)) return;
    }
    await onDelete?.(row);
  }

  function exportData() {
    if (onExport) {
      void onExport(sortedRows);
      return;
    }
    const header = columns.map((column) => column.label);
    const lines = [header.map(csvEscape).join(",")];
    for (const row of sortedRows) {
      lines.push(columns.map((column) => csvEscape(textValue(row, column.key))).join(","));
    }
    downloadTextFile(`\uFEFF${lines.join("\r\n")}`, `${exportFileName}.csv`, "text/csv;charset=utf-8");
  }

  if (loading) return <AdminSpinner label="Memuat tabel…" />;

  return (
    <section className="admin-table-card">
      <div className="admin-table-toolbar">
        <div className="admin-table-toolbar-left">
          {searchable && (
            <label className="admin-table-search">
              <span aria-hidden="true">⌕</span>
              <span className="sr-only">Cari data</span>
              <input
                value={query}
                onChange={(event) => { setQuery(event.target.value); setPage(1); }}
                placeholder="Cari data…"
                type="search"
              />
            </label>
          )}
          <span className="admin-table-count">{sortedRows.length} data</span>
        </div>
        <div className="admin-table-toolbar-actions">
          <button type="button" className="admin-button admin-button-secondary" onClick={exportData} disabled={!sortedRows.length}>
            Export CSV
          </button>
          {onAdd && (
            <button type="button" className="admin-button admin-button-primary" onClick={onAdd}>
              + {addLabel}
            </button>
          )}
        </div>
      </div>

      {!sortedRows.length ? (
        <AdminEmptyState
          title={query ? "Data tidak ditemukan" : emptyTitle}
          description={query ? "Ubah kata kunci pencarian atau hapus filter." : emptyDescription}
          icon={query ? "⌕" : "◌"}
        />
      ) : (
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                {renderDetail && <th aria-label="Detail" className="w-10" />}
                {columns.map((column) => (
                  <th key={column.key} className={column.className}>
                    {column.sortable ? (
                      <button type="button" onClick={() => toggleSort(column.key)} className="admin-table-sort">
                        {column.label}
                        <span aria-hidden="true">{sortKey === column.key ? (sortDirection === "asc" ? "↑" : "↓") : "↕"}</span>
                      </button>
                    ) : (
                      column.label
                    )}
                  </th>
                ))}
                {(onEdit || onDelete) && <th className="admin-table-actions-head">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, index) => {
                const id = getId(row, index);
                const isExpanded = expanded === id;
                return (
                  <React.Fragment key={id}>
                    <tr>
                      {renderDetail && (
                        <td>
                          <button
                            type="button"
                            className="admin-icon-button"
                            aria-expanded={isExpanded}
                            aria-label={isExpanded ? "Tutup detail" : "Lihat detail"}
                            onClick={() => setExpanded(isExpanded ? null : id)}
                          >
                            {isExpanded ? "▾" : "▸"}
                          </button>
                        </td>
                      )}
                      {columns.map((column) => (
                        <td key={column.key} className={column.className}>
                          {column.render ? column.render(row) : textValue(row, column.key) || "—"}
                        </td>
                      ))}
                      {(onEdit || onDelete) && (
                        <td className="admin-table-actions">
                          {onEdit && (
                            <button type="button" className="admin-button admin-button-ghost" onClick={() => onEdit(row)}>
                              Edit
                            </button>
                          )}
                          {onDelete && (
                            <button type="button" className="admin-button admin-button-danger-ghost" onClick={() => void remove(row)}>
                              Hapus
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                    {renderDetail && isExpanded && (
                      <tr className="admin-table-detail">
                        <td colSpan={columnCount}>
                          {renderDetail(row)}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {sortedRows.length > pageSize && (
        <div className="admin-pagination">
          <span>
            {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, sortedRows.length)} dari {sortedRows.length}
          </span>
          <div>
            <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1}>
              ← Sebelumnya
            </button>
            <span>{currentPage} / {pageCount}</span>
            <button type="button" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={currentPage === pageCount}>
              Berikutnya →
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
