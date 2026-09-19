import { NextRequest, NextResponse } from "next/server";

const MYMEMORY_URL = "https://api.mymemory.translated.net/get";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const targetLang = typeof body?.targetLang === "string" ? body.targetLang : "en";

    if (!text) {
      return NextResponse.json({ error: "Teks kosong" }, { status: 400 });
    }

    const sourceLang = targetLang === "en" ? "id" : "en";
    const langPair = `${sourceLang}|${targetLang}`;
    const params = new URLSearchParams({
      q: text.slice(0, 5000),
      langpair: langPair,
      mt: "1",
    });

    const response = await fetch(`${MYMEMORY_URL}?${params.toString()}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!response.ok) {
      console.error("MyMemory API error:", response.status);
      return NextResponse.json(
        { error: `Layanan terjemahan tidak tersedia (${response.status})` },
        { status: 502 }
      );
    }

    const data = await response.json();
    const translatedText =
      typeof data?.responseData?.translatedText === "string"
        ? data.responseData.translatedText.trim()
        : "";

    if (!translatedText) {
      return NextResponse.json(
        { error: "Hasil terjemahan kosong" },
        { status: 502 }
      );
    }

    return NextResponse.json({ translatedText });
  } catch (error) {
    console.error("Error translate-text:", error);
    return NextResponse.json(
      { error: "Gagal menerjemahkan teks" },
      { status: 500 }
    );
  }
}