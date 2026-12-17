"use client";

import React from "react";
import type { Message } from "@/types";
import { AdminTable } from "@/components/admin/AdminTable";

interface Props {
  messages: Message[];
  handleDelete: (table: string, id: number, callback: () => void) => void;
  fetchMessages: () => void;
}

export default function MessagesManager({ messages, handleDelete, fetchMessages }: Props) {
  return (
    <div className="admin-card space-y-4 p-5">
      <h2 className="border-b border-slate-200 pb-3 text-sm font-bold text-gray-900">Pesan Masuk Pengunjung Website</h2>
      <AdminTable
        rows={messages}
        columns={[
          { key: "sender_name", label: "Pengirim", sortable: true },
          { key: "email", label: "Email", sortable: true },
          { key: "subject", label: "Subjek", sortable: true },
          {
            key: "created_at",
            label: "Waktu",
            sortable: true,
            render: (msg) => new Date(msg.created_at).toLocaleString("id-ID"),
          },
        ]}
        getId={(msg) => msg.id}
        emptyTitle="Belum ada pesan masuk"
        emptyDescription="Pesan dari formulir kontak akan tampil di sini."
        onDelete={(msg) => handleDelete("contact_messages", msg.id, fetchMessages)}
        renderDetail={(msg) => (
          <div className="max-w-3xl space-y-2 p-2">
            <p className="text-xs font-bold text-[#1565C0]">{msg.subject}</p>
            <p className="whitespace-pre-wrap text-xs text-gray-600">{msg.message}</p>
          </div>
        )}
        exportFileName="pesan-masuk"
      />
    </div>
  );
}