"use client";

import React from "react";
import Image from "next/image";
import { getLandingCopy } from "@/lib/landing-language.mjs";

export function SiteFooter({ lang = "id" }) {
  const f = getLandingCopy(lang).footer;

  return (
    <footer className="relative w-full pt-10 sm:pt-14 md:pt-16 pb-6 sm:pb-8 px-2 sm:px-6 md:px-8 select-none">
      {/* 1. Baris Atas: Slogan Kiri & 3 Kolom Tautan Navigasi Kanan */}
      <div className="flex flex-col lg:flex-row justify-between items-start gap-8 sm:gap-10">
        {/* Slogan Kiri: 2 Baris Huruf Besar Fredoka Black */}
        <div className="max-w-xs sm:max-w-sm">
          <h2
            style={{ fontFamily: "var(--font-fredoka), 'Fredoka', cursive, sans-serif" }}
            className="font-black text-2xl sm:text-3xl md:text-[34px] lg:text-[38px] uppercase tracking-[-0.015em] text-black leading-[1.05]"
          >
            {f.sloganLine1} <br />
            {f.sloganLine2}
          </h2>
        </div>

        {/* 3 Kolom Links Navigasi */}
        <div className="grid grid-cols-3 gap-3 sm:gap-8 md:gap-12 w-full lg:w-auto">
          {/* Kolom 1: Menu Mie Elon Musk */}
          <div className="flex flex-col space-y-2 text-xs sm:text-sm font-bold text-black">
            <a href="#highlight" className="hover:opacity-70 transition-opacity">Elon Dark Matter</a>
            <a href="#highlight" className="hover:opacity-70 transition-opacity">Full Stack</a>
            <a href="#highlight" className="hover:opacity-70 transition-opacity">Tesla Reactor</a>
            <a href="#highlight" className="hover:opacity-70 transition-opacity">Fusion Cheese Bites</a>
            <a href="#indulgence" className="hover:opacity-70 transition-opacity">Starlink Blue</a>
          </div>

          {/* Kolom 2: Informasi & Layanan */}
          <div className="flex flex-col space-y-2 text-xs sm:text-sm font-bold text-black">
            <a href="#stories" className="hover:opacity-70 transition-opacity">{f.aboutUs}</a>
            <a href="#hero" className="hover:opacity-70 transition-opacity">{f.outletLabel}</a>
            <a href="#hero" className="hover:opacity-70 transition-opacity">{f.halalLabel}</a>
            <a href="#hero" className="hover:opacity-70 transition-opacity">{f.privacyLabel}</a>
          </div>

          {/* Kolom 3: Media Sosial */}
          <div className="flex flex-col space-y-2 text-xs sm:text-sm font-bold text-black">
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="hover:opacity-70 transition-opacity">Facebook</a>
            <a href="https://instagram.com/mieelonmusk.id" target="_blank" rel="noopener noreferrer" className="hover:opacity-70 transition-opacity">Instagram</a>
            <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="hover:opacity-70 transition-opacity">Twitter (X)</a>
            <a href="https://tiktok.com" target="_blank" rel="noopener noreferrer" className="hover:opacity-70 transition-opacity">TikTok</a>
          </div>
        </div>
      </div>

      {/* 2. Baris Bawah: Typography Raksasa Wordmark "MIE ELON MUSK" + Logo Resmi */}
      <div className="mt-8 sm:mt-12 md:mt-16 flex items-center gap-2.5 min-[400px]:gap-3 sm:gap-4 md:gap-5 lg:gap-6 w-full overflow-hidden">
        {/* Logo Resmi Mie Elon Musk */}
        <div className="shrink-0 h-12 w-12 min-[360px]:h-14 min-[360px]:w-14 min-[400px]:h-16 min-[400px]:w-16 sm:h-24 sm:w-24 md:h-28 md:w-28 lg:h-36 lg:w-36 overflow-hidden rounded-full bg-white ring-2 sm:ring-4 ring-white shadow-[0_4px_16px_rgba(0,0,0,0.16)] flex items-center justify-center">
          <Image
            src="/images/logo-mie-elon-musk-bw.jpg"
            alt={f.logoAlt}
            width={200}
            height={200}
            unoptimized
            className="h-full w-full object-cover scale-[1.18] select-none"
          />
        </div>

        {/* Wordmark Raksasa MIE ELON MUSK */}
        <p
          style={{ fontFamily: "var(--font-fredoka), 'Fredoka', cursive, sans-serif" }}
          className="font-black text-[22px] min-[360px]:text-[24px] min-[400px]:text-[26px] sm:text-[42px] md:text-[58px] lg:text-[74px] uppercase text-black leading-none tracking-tight select-none whitespace-nowrap"
        >
          {f.wordmark}
        </p>
      </div>
    </footer>
  );
}
