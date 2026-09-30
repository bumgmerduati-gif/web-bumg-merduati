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

const MenuBar = ({ editor }: { editor: any }) => {
  if (!editor) return null;

  return (
    <div className="flex flex-wrap gap-1 mb-2 p-2 border border-gray-200 rounded-lg bg-gray-50">
      <button
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={`px-3 py-1 text-xs rounded ${
          editor.isActive("bold") ? "bg-[#1d4e89] text-white" : "bg-gray-200 hover:bg-gray-300"
        }`}
      >
        <b>B</b>
      </button>
      <button
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={`px-3 py-1 text-xs rounded ${
          editor.isActive("italic") ? "bg-[#1d4e89] text-white" : "bg-gray-200 hover:bg-gray-300"
        }`}
      >
        <i>I</i>
      </button>
      <button
        onClick={() => editor.chain().focus().toggleStrike().run()}
        className={`px-3 py-1 text-xs rounded ${
          editor.isActive("strike") ? "bg-[#1d4e89] text-white" : "bg-gray-200 hover:bg-gray-300"
        }`}
      >
        <s>S</s>
      </button>
      <button
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={`px-3 py-1 text-xs rounded ${
          editor.isActive("bulletList") ? "bg-[#1d4e89] text-white" : "bg-gray-200 hover:bg-gray-300"
        }`}
      >
        • List
      </button>
      <button
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={`px-3 py-1 text-xs rounded ${
          editor.isActive("orderedList") ? "bg-[#1d4e89] text-white" : "bg-gray-200 hover:bg-gray-300"
        }`}
      >
        1. List
      </button>
      <button
        onClick={() => editor.chain().focus().setHeading({ level: 2 }).run()}
        className={`px-3 py-1 text-xs rounded ${
          editor.isActive("heading", { level: 2 }) ? "bg-[#1d4e89] text-white" : "bg-gray-200 hover:bg-gray-300"
        }`}
      >
        H2
      </button>
      <button
        onClick={() => editor.chain().focus().setHeading({ level: 3 }).run()}
        className={`px-3 py-1 text-xs rounded ${
          editor.isActive("heading", { level: 3 }) ? "bg-[#1d4e89] text-white" : "bg-gray-200 hover:bg-gray-300"
        }`}
      >
        H3
      </button>
      <button
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={`px-3 py-1 text-xs rounded ${
          editor.isActive("blockquote") ? "bg-[#1d4e89] text-white" : "bg-gray-200 hover:bg-gray-300"
        }`}
      >
        “ Quote
      </button>
      <button
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
        className="px-3 py-1 text-xs rounded bg-gray-200 hover:bg-gray-300"
      >
        —
      </button>
      <button
        onClick={() => {
          const url = prompt("Masukkan URL link");
          if (url) editor.chain().focus().setLink({ href: url }).run();
        }}
        className={`px-3 py-1 text-xs rounded ${
          editor.isActive("link") ? "bg-[#1d4e89] text-white" : "bg-gray-200 hover:bg-gray-300"
        }`}
      >
        🔗 Link
      </button>
      <button
        onClick={() => editor.chain().focus().unsetLink().run()}
        className="px-3 py-1 text-xs rounded bg-gray-200 hover:bg-gray-300"
      >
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
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      onChange(html);
    },
    editorProps: {
      attributes: {
        class: `prose prose-sm max-w-none focus:outline-none p-4 min-h-[${height}px] border border-gray-300 rounded-lg bg-white`,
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
          color: #1d4e89;
          text-decoration: underline;
        }
      `}</style>
    </div>
  );
}