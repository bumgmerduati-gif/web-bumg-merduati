"use client";

import DampakNavigation from "@/components/DampakNavigation";

export default function DampakLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <DampakNavigation />
      {children}
    </>
  );
}
