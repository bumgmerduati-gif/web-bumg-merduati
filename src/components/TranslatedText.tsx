"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { translateText } from "@/lib/translate";
import { sanitizeHtml } from "@/lib/sanitizeHtml";

// Cache hasil terjemahan di memori agar tidak memanggil API berulang kali.
const translationCache = new Map<string, string>();

export function useTranslatedText(text: string | null | undefined): string {
  const { language } = useLanguage();
  const target = language === "id" ? "id" : "en";
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    if (!text || target === "id") {
      setResult(null);
      return;
    }

    const cacheKey = `${target}:${text}`;
    if (translationCache.has(cacheKey)) {
      setResult(translationCache.get(cacheKey) || null);
      return;
    }

    let active = true;
    translateText(text, target)
      .then((translated) => {
        if (active && translated) {
          translationCache.set(cacheKey, translated);
          setResult(translated);
        }
      })
      .catch((error) => {
        console.error("Gagal menerjemahkan:", error);
        if (active) setResult(null);
      });

    return () => {
      active = false;
    };
  }, [text, target]);

  return result ?? (text || "");
}

export function TranslatedText({
  text,
  className,
}: {
  text: string | null | undefined;
  className?: string;
}) {
  const rendered = useTranslatedText(text);
  return <span className={className}>{rendered}</span>;
}

export function TranslatedHTML({
  html,
  className,
}: {
  html: string | null | undefined;
  className?: string;
}) {
  const rendered = useTranslatedText(html);
  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: sanitizeHtml(rendered) }}
    />
  );
}