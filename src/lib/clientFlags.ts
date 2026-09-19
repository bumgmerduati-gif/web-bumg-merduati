"use client";
export async function isLocalOnly(): Promise<boolean> {
  try {
    if (typeof window !== "undefined") {
      if (window.localStorage.getItem("timang-force-local") === "1") return true;
    }
  } catch { /* abaikan */ }
  return process.env.NEXT_PUBLIC_FORCE_LOCAL === "1";
}
