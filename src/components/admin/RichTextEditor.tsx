"use client";

import React, { useState, useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  height?: number;
}

function safeLinkUrl(raw: string): string | null {
  const url = raw.trim();
  if (!url) return null;
  // Hanya protokol yang aman untuk konten yang nanti dirender sebagai HTML.
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
  // Tanpa skema: anggap https agar "example.com" tidak jadi relatif.
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(url)) return `https://${url}`;
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const MenuBar = ({ editor }: { editor: any }) => {
  if (!editor) return null;

  const btn = (active: boolean) =>
    `px-3 py-1 text-xs rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1565C0] ${
      active ? "bg-[#1565C0] text-white" : "bg-gray-200 hover:bg-gray-300"
    }`;

  return (
    <div className="flex flex-wrap gap-1 mb-2 p-2 border border-gray-200 rounded-lg bg-gray-50">
      <button type="button" aria-label="Tebal" aria-pressed={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()} className={btn(editor.isActive("bold"))}>
        <b>B</b>
      </button>
      <button type="button" aria-label="Miring" aria-pressed={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()} className={btn(editor.isActive("italic"))}>
        <i>I</i>
      </button>
      <button type="button" aria-label="Coret" aria-pressed={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()} className={btn(editor.isActive("strike"))}>
        <s>S</s>
      </button>
      <button type="button" aria-label="Daftar butir" aria-pressed={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()} className={btn(editor.isActive("bulletList"))}>
        • List
      </button>
      <button type="button" aria-label="Daftar bernomor" aria-pressed={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()} className={btn(editor.isActive("orderedList"))}>
        1. List
      </button>
      <button type="button" aria-label="Judul tingkat 2" aria-pressed={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().setHeading({ level: 2 }).run()} className={btn(editor.isActive("heading", { level: 2 }))}>
        H2
      </button>
      <button type="button" aria-label="Judul tingkat 3" aria-pressed={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().setHeading({ level: 3 }).run()} className={btn(editor.isActive("heading", { level: 3 }))}>
        H3
      </button>
      <button type="button" aria-label="Kutipan" aria-pressed={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()} className={btn(editor.isActive("blockquote"))}>
        “ Quote
      </button>
      <button type="button" aria-label="Garis pemisah" onClick={() => editor.chain().focus().setHorizontalRule().run()} className={btn(false)}>
        —
      </button>
      <button
        type="button"
        aria-label="Tambah tautan"
        aria-pressed={editor.isActive("link")}
        onClick={() => {
          const raw = prompt("Masukkan URL link (https://...)");
          const url = raw ? safeLinkUrl(raw) : null;
          if (url) editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
        }}
        className={btn(editor.isActive("link"))}
      >
        🔗 Link
      </button>
      <button type="button" aria-label="Hapus tautan" onClick={() => editor.chain().focus().unsetLink().run()} className={btn(false)}>
        🔗 Unlink
      </button>
    </div>
  );
};

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "Tulis konten di sini...",
  height = 300,
}: RichTextEditorProps) {
  const [isClient, setIsClient] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3, 4, 5, 6],
        },
        // StarterKit v3 sudah membawa `link` — jangan tambah extension Link
        // lagi (dulu memicu "[tiptap] Duplicate extension names found").
        link: {
          openOnClick: false,
          autolink: true,
        },
      }),
      Image,
    ],
    content: value,
    // Next.js merender komponen ini di server lebih dulu; Tiptap v3 butuh
    // `immediatelyRender: false` agar tidak memicu peringatan hydration.
    immediatelyRender: false,
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      onChange(html);
    },
    editorProps: {
      attributes: {
        class: "prose prose-sm max-w-none focus:outline-none p-4 border border-gray-300 rounded-lg bg-white",
        "aria-label": "Area konten",
      },
    },
  });

  // Update editor content when external value changes (e.g., when editing existing content)
  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      // Only update if the value is different and not caused by internal change
      // We need to check if the editor is focused to avoid overriding user input
      if (!editor.isFocused) {
        editor.commands.setContent(value);
      }
    }
  }, [editor, value]);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) {
    return <div className="h-48 bg-gray-100 animate-pulse rounded-lg" />;
  }

  return (
    <div className="rich-text-editor border border-gray-200 rounded-lg overflow-hidden">
      <MenuBar editor={editor} />
      <EditorContent editor={editor} />
      <style jsx>{`
        .rich-text-editor :global(.ProseMirror) {
          min-height: ${height}px;
          padding: 0.75rem;
          outline: none;
        }
        .rich-text-editor :global(.ProseMirror p) {
          margin: 0.5em 0;
        }
        .rich-text-editor :global(.ProseMirror h1) {
          font-size: 2em;
          font-weight: bold;
        }
        .rich-text-editor :global(.ProseMirror h2) {
          font-size: 1.5em;
          font-weight: bold;
        }
        .rich-text-editor :global(.ProseMirror h3) {
          font-size: 1.17em;
          font-weight: bold;
        }
        .rich-text-editor :global(.ProseMirror ul) {
          list-style: disc;
          padding-left: 1.5em;
        }
        .rich-text-editor :global(.ProseMirror ol) {
          list-style: decimal;
          padding-left: 1.5em;
        }
        .rich-text-editor :global(.ProseMirror blockquote) {
          border-left: 3px solid #ddd;
          padding-left: 1em;
          color: #666;
        }
        .rich-text-editor :global(.ProseMirror a) {
          color: #1565C0;
          text-decoration: underline;
        }
      `}</style>
    </div>
  );
}