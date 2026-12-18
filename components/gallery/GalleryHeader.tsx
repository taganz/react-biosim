"use client";

import Link from "next/link";
import { ReactNode } from "react";
import LangSelect from "@/components/i18n/LangSelect";
import LangSync from "@/components/i18n/LangSync";

/** the top of the gallery pages: a link back, the language selector, the title and what goes under it */
export default function GalleryHeader({ back, title, children }: {
  back: { href: string; label: string }; title: string; children: ReactNode;
}) {
  return (
    <header className="border-b border-[#ddd] bg-white">
      <LangSync />
      <div className="mx-auto max-w-6xl px-4 py-4">
        <nav className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          <Link href={back.href} className="text-[#2348c4] underline hover:no-underline">← {back.label}</Link>
          <LangSelect className="border border-[#9a9a9a] bg-white text-[#1a1a1a]" />
        </nav>
        <h1 className="text-2xl font-bold">{title}</h1>
        {children}
      </div>
    </header>
  );
}
