"use client";
import React from "react";
import type { Message } from "@/types";

interface Props {
  messages: Message[];
  handleDelete: (table: string, id: number, callback: () => void) => void;
  fetchMessages: () => void;
}

export default function MessagesManager({ messages, handleDelete, fetchMessages }: Props) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Pesan Masuk Pengunjung Website</h2>
      {messages.length === 0 ? (
        <p className="text-xs text-gray-400 py-4 text-center">Belum ada pesan masuk.</p>
      ) : (
        <div className="divide-y space-y-4">
          {messages.map((msg) => (
            <div key={msg.id} className="pt-4 flex justify-between items-start gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold text-gray-800">{msg.sender_name}</h3>
                  <span className="text-[10px] text-gray-400">({msg.email})</span>
                </div>
                <p className="text-xs font-bold text-[#1d4e89]">{msg.subject}</p>
                <p className="text-xs text-gray-600 pt-1">{msg.message}</p>
                <p className="text-[10px] text-gray-400">{new Date(msg.created_at).toLocaleString("id-ID")}</p>
              </div>
              <button onClick={() => handleDelete("contact_messages", msg.id, fetchMessages)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}