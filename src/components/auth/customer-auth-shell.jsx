"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function CustomerAuthShell({ title, subtitle, backHref, children }) {
  const router = useRouter();

  const handleBack = () => {
    if (backHref) {
      router.push(backHref);
      return;
    }
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  return (
    <div
      data-lenis-prevent="true"
      className="min-h-screen w-full relative overflow-hidden bg-[#FAF7F2] font-sans text-[#161616] flex items-center justify-center"
    >
      <button
        type="button"
        onClick={handleBack}
        aria-label="Kembali ke halaman sebelumnya"
        className="fixed top-5 left-5 z-50 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white text-neutral-800 text-xs font-semibold shadow-sm hover:shadow transition-all border border-black/10 active:scale-95 backdrop-blur-sm cursor-pointer"
      >
        <span>Kembali</span>
      </button>

      {/* Background lengkungan kuning khas Mie Elon Musk */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <svg className="w-full h-full" viewBox="0 0 1000 1000" preserveAspectRatio="none" fill="none">
          <path d="M 0 0 L 1000 0 L 1000 65 C 560 90, 270 460, 0 980 L 0 1000 L 0 0 Z" fill="#F5A623" />
        </svg>
      </div>

      {/* Aksen doodle zig-zag */}
      <svg className="absolute top-8 left-6 sm:left-12 w-8 h-8 z-20 pointer-events-none" viewBox="0 0 28 28" fill="none">
        <path d="M4 6 L16 11 L10 13 L22 22" stroke="#161616" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <svg className="hidden sm:block absolute top-7 left-[46%] w-8 h-8 z-20 pointer-events-none" viewBox="0 0 28 28" fill="none">
        <path d="M6 4 L18 10 L12 12 L24 22" stroke="#161616" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <svg className="hidden md:block absolute bottom-8 left-[45%] w-7 h-7 z-20 pointer-events-none" viewBox="0 0 28 28" fill="none">
        <path d="M5 6 L15 11 L10 12 L20 21" stroke="#161616" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <svg className="absolute top-[48%] sm:top-[52%] right-6 sm:right-16 w-7 h-7 z-20 pointer-events-none" viewBox="0 0 28 28" fill="none">
        <path d="M4 5 L15 10 L10 12 L21 20" stroke="#F5A623" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      {/* Doodle mangkuk mie */}
      <div className="hidden md:block absolute top-[5%] lg:top-[5.5%] xl:top-[6%] -left-[50px] lg:-left-[70px] xl:-left-[85px] w-[640px] lg:w-[720px] xl:w-[760px] h-[550px] lg:h-[620px] xl:h-[655px] z-5 pointer-events-none opacity-95">
        <Image
          src="/images/doodle-bowl-noodle-full.svg"
          alt="Ilustrasi Mangkuk Mie"
          width={720}
          height={620}
          unoptimized
          priority
          className="w-full h-full object-contain object-left"
        />
      </div>

      {/* Daun botanik sudut kanan atas & bawah */}
      <svg className="absolute top-2 right-10 sm:right-14 w-24 h-24 sm:w-28 sm:h-28 z-10 pointer-events-none opacity-85 rotate-[-20deg]" viewBox="0 0 100 100" fill="none">
        <path d="M10 90 Q30 40, 85 15 Q70 65, 10 90 Z" fill="#527926" opacity="0.85" />
        <path d="M10 90 Q40 50, 85 15" stroke="#395517" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <svg className="absolute -bottom-10 -right-10 w-52 h-52 sm:w-64 sm:h-64 z-10 pointer-events-none opacity-25" viewBox="0 0 200 200" fill="none">
        <path d="M50 200 C30 160, 40 120, 80 90 C120 60, 160 70, 180 110 C200 150, 190 190, 150 200 Z" fill="#3F5524" />
      </svg>

      {/* Strip vertikal kuliner (desktop) */}
      <div className="hidden md:flex flex-col justify-between items-center w-[170px] lg:w-[200px] xl:w-[220px] bg-[#0E0E10] h-full absolute left-[8%] lg:left-[10%] xl:left-[11%] top-0 z-10 pt-5 pb-7 shadow-2xl overflow-hidden select-none">
        <div className="absolute inset-0 pointer-events-none z-0">
          <Image
            src="/images/strip-bg-dimmed.png"
            alt="Suasana Kuliner Mie Elon Musk"
            fill
            sizes="(max-width: 1280px) 200px, 220px"
            priority
            unoptimized
            className="object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0E0E10]/85 via-transparent to-[#0E0E10]/90" />
        </div>
        <Link href="/" className="relative z-10 flex flex-col items-center text-center px-2">
          <Image
            src="/images/logo-mie-black.png"
            alt="Logo Mie Elon Musk"
            width={760}
            height={684}
            className="h-8 w-auto object-contain invert mb-1.5"
          />
          <span className="text-white text-[10px] tracking-[0.25em] font-semibold uppercase leading-tight drop-shadow-sm">
            MIE ELON MUSK
          </span>
          <span className="text-[#9CA3AF] text-[8.5px] tracking-wider uppercase mt-0.5">
            Outlet Cikarang
          </span>
        </Link>
        <div className="relative z-10 text-[9px] text-[#9CA3AF] tracking-wider uppercase font-medium">
          Akun Pelanggan
        </div>
      </div>

      {/* Kluster 3 mangkuk mie */}
      <div className="hidden md:block absolute top-[11.5%] lg:top-[12%] xl:top-[12.5%] left-[3%] lg:left-[4.5%] xl:left-[5.5%] z-20 pointer-events-none w-[330px] lg:w-[390px] xl:w-[440px] h-[520px] lg:h-[600px] xl:h-[660px]">
        <div className="absolute top-0 left-[6%] w-[82%] drop-shadow-[0_24px_42px_rgba(0,0,0,0.55)] z-30 transition-transform duration-500 hover:scale-105 pointer-events-auto">
          <Image src="/images/login-bowl-top.png" alt="Mie Elon Musk" width={360} height={296} priority unoptimized className="w-full h-auto object-contain" />
        </div>
        <div className="absolute top-[46%] left-[42%] w-[58%] drop-shadow-[0_20px_35px_rgba(0,0,0,0.5)] z-20 transition-transform duration-500 hover:scale-105 pointer-events-auto">
          <Image src="/images/login-bowl-mid.png" alt="Mie Hompimpa" width={250} height={205} unoptimized className="w-full h-auto object-contain" />
        </div>
        <div className="absolute top-[62%] left-[4%] w-[46%] drop-shadow-[0_18px_32px_rgba(0,0,0,0.45)] z-10 transition-transform duration-500 hover:scale-105 pointer-events-auto">
          <Image src="/images/login-bowl-bot.png" alt="Mie Kuah Spesial" width={200} height={208} unoptimized className="w-full h-auto object-contain" />
        </div>
      </div>

      {/* Container form */}
      <div className="relative z-30 w-full max-w-[400px] sm:max-w-[420px] mx-auto px-4 sm:px-6 py-16 md:py-10 md:ml-[51%] lg:ml-[54%] xl:ml-[56%]">
        <div className="space-y-5 bg-white/95 md:bg-white/90 backdrop-blur-sm p-6 sm:p-7 rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-black/5">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 mb-2 md:hidden">
              <Image src="/images/logo-mie-black.png" alt="Logo Mie Elon Musk" width={760} height={684} className="h-6 w-auto object-contain" />
              <span className="font-display font-black text-lg uppercase tracking-tight text-black">ELON MUSK</span>
            </div>
            <h1 className="font-display text-2xl sm:text-[26px] font-black uppercase tracking-tight text-[#161616]">
              {title}
            </h1>
            {subtitle && <p className="text-xs font-medium text-neutral-500 mt-1">{subtitle}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
