"use client";

import React from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";

const COMBO_PERKS = ["Mie Favorit", "Snack Crispy", "Minuman Segar"];

/**
 * Bottom Promotional Banner ("Exclusive Offer Up to 30% OFF"):
 * - Layar HP (< 1024px): Mempertahankan kartu kuning ringkas eksisting tanpa stroke.
 * - Layar Laptop (>= 1024px): Tata letak panggung kombo lebar penuh (seimbang 1200px, tanpa stroke & tanpa emoji)
 *   dengan lapisan gelombang kurva multi-warna emas-karamel-terakota yang nyambung dengan banner atas.
 */
export default function OrderingOfferBanner({ allItems = [], onSelectProduct }) {
  const handleOrderCombo = () => {
    if (!onSelectProduct || allItems.length === 0) return;
    const combatA =
      allItems.find((i) => i.id === "combat-a" || i.id.endsWith("-combat-a")) || allItems[0];
    if (combatA) onSelectProduct(combatA);
  };

  return (
    <div
      data-ordering="offer"
      onClick={handleOrderCombo}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleOrderCombo();
        }
      }}
      aria-label="Promo Exclusive Offer Up to 30% OFF Paket Kombo Pilihan"
      className="mt-5 rounded-[22px] sm:rounded-[24px] bg-gradient-to-r from-[#FFF0B8] via-[#FFE082] to-[#FFCA28] p-4 sm:p-4.5 shadow-sm relative overflow-hidden flex items-center justify-between cursor-pointer group select-none"
    >
      {/* Gelombang Kurva Latar Kreatif Khusus Laptop (Tanpa Stroke) */}
      <div className="hidden lg:block absolute inset-0 pointer-events-none overflow-hidden">
        <svg
          viewBox="0 0 1200 245"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="w-full h-full"
        >
          <path
            d="M 520 0 C 460 110, 620 155, 560 245 L 1200 245 L 1200 0 Z"
            fill="rgba(234, 88, 12, 0.14)"
          />
          <path
            d="M 740 0 C 680 95, 830 165, 760 245 L 1200 245 L 1200 0 Z"
            fill="rgba(166, 28, 20, 0.16)"
          />
        </svg>
        <div
          className="absolute top-1/2 -translate-y-1/2 right-[18%] w-[360px] h-[360px] rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(255, 255, 255, 0.78) 0%, rgba(255, 212, 0, 0.25) 45%, transparent 72%)",
            filter: "blur(18px)",
          }}
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-7 left-[43%] text-[148px] font-black tracking-tighter text-[#A61C14]/[0.07] leading-none select-none"
        >
          30%
        </span>
      </div>

      {/* Kolom Kiri: Copywriting Promo & Tombol CTA */}
      <div data-ordering="offer-copy" className="w-[48%] min-w-0 pr-1 z-10 flex flex-col items-start">
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-[9.5px] lg:text-[10.5px] font-bold text-[#92400E] lg:bg-[#1D0B04] lg:text-[#FFD400] lg:px-3 lg:py-1 lg:rounded-full lg:shadow-xs tracking-[0.08em] uppercase leading-none">
          <span>EXCLUSIVE OFFER</span>
          <span className="hidden lg:inline">• PAKET KOMBO</span>
        </span>

        <h4 className="text-[18px] sm:text-[19px] font-bold text-[#1F1610] tracking-[-0.02em] leading-tight mt-1">
          Up to <span className="lg:text-[#A61C14]">30% OFF</span>
        </h4>

        <p className="text-[10px] text-[#5C3A1B] font-medium leading-snug mt-0.5 line-clamp-2 lg:line-clamp-none">
          Khusus paket kombo pilihan.
          <span className="hidden lg:inline">
            {" "}Makan bareng jadi lebih hemat setiap hari!
          </span>
        </p>

        {/* Chip Isi Paket (Tanpa Stroke) */}
        <div className="hidden lg:flex flex-nowrap items-center gap-1.5 mt-2">
          {COMBO_PERKS.map((perk) => (
            <span
              key={perk}
              className="whitespace-nowrap px-2.5 py-1 rounded-full bg-white/85 backdrop-blur-xs text-[#451A03] text-[10px] xl:text-[10.5px] font-semibold leading-none shadow-2xs"
            >
              {perk}
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOrderCombo();
          }}
          className="mt-2.5 lg:mt-3.5 bg-[#FFD400] lg:bg-[#1D0B04] hover:bg-[#E6BF00] lg:hover:bg-black active:scale-95 text-gray-950 lg:text-[#FFD400] font-bold text-[10.5px] lg:text-[13px] pl-3.5 lg:pl-5 pr-1.5 lg:pr-2 py-1.5 lg:py-2 rounded-full inline-flex items-center gap-1.5 lg:gap-2.5 shadow-[0_2px_8px_rgba(255,212,0,0.3)] lg:shadow-[0_6px_16px_rgba(31,22,16,0.22)] transition-all cursor-pointer select-none"
        >
          <span>Order Now</span>
          <span className="w-4 h-4 lg:w-6 lg:h-6 rounded-full bg-gray-950 lg:bg-[#FFD400] text-white lg:text-gray-950 flex items-center justify-center shrink-0 shadow-xs group-hover:translate-x-0.5 transition-transform">
            <ArrowRight className="w-2.5 h-2.5 lg:w-3.5 lg:h-3.5 stroke-[2.5]" />
          </span>
        </button>
      </div>

      {/* Panggung Visual Makanan */}
      <div
        data-ordering="offer-visual"
        className="absolute right-12 sm:right-14 top-1/2 -translate-y-1/2 w-[165px] sm:w-[185px] h-[105px] sm:h-[115px] z-10 pointer-events-none select-none flex items-center justify-center"
      >
        <div className="hidden lg:block relative w-[165px] h-[145px] -mr-12 translate-y-2 opacity-95 drop-shadow-[0_12px_20px_rgba(0,0,0,0.25)] transition-transform duration-300 group-hover:-translate-x-1">
          <Image
            src="/images/menu/tesla-reactor-hero.png"
            alt="Tesla Reactor"
            fill
            sizes="180px"
            className="object-contain"
          />
        </div>

        <div className="relative w-full h-full lg:w-[310px] lg:h-[195px] z-20 drop-shadow-[0_8px_16px_rgba(0,0,0,0.22)] lg:drop-shadow-[0_14px_26px_rgba(0,0,0,0.28)] transition-transform duration-300 group-hover:scale-[1.03]">
          <Image
            src="/images/mie-elon-musk-combo-nobg.png"
            alt="Paket Kombo Mie Elon Musk"
            fill
            sizes="(min-width: 1024px) 320px, 190px"
            className="object-contain"
            priority
          />
        </div>

        <div className="hidden lg:block relative w-[120px] h-[155px] -ml-11 translate-y-1 drop-shadow-[0_12px_20px_rgba(0,0,0,0.24)] transition-transform duration-300 group-hover:translate-x-1">
          <Image
            src="/images/menu/starlink-blue.png"
            alt="Starlink Blue"
            fill
            sizes="140px"
            className="object-contain"
          />
        </div>
      </div>

      {/* Stiker Medali 30% OFF (Tanpa Stroke) */}
      <div
        data-ordering="offer-badge"
        className="w-[70px] h-[70px] sm:w-[74px] sm:h-[74px] rounded-full bg-white shadow-[0_6px_18px_rgba(0,0,0,0.14)] flex flex-col items-center justify-center text-center select-none shrink-0 z-20 relative transition-transform duration-300 lg:-rotate-6 lg:group-hover:rotate-0 lg:group-hover:scale-105"
        style={{
          fontFamily: '"Speedee", "Arial Black", "Impact", "Helvetica Neue", -apple-system, sans-serif',
        }}
      >
        <span className="hidden lg:inline-block absolute -top-2.5 bg-[#A61C14] text-white text-[9px] font-extrabold tracking-widest uppercase px-2.5 py-0.5 rounded-full shadow-xs">
          HEMAT
        </span>
        <div className="flex items-start justify-center leading-[0.82] text-[#C23B12]">
          <span className="text-[34px] font-black tracking-[-0.05em]">30</span>
          <span className="text-[18px] font-black tracking-[-0.02em] mt-[1px] ml-[0.5px]">%</span>
        </div>
        <span className="text-[15px] font-black text-[#A61C14] tracking-[0.04em] leading-[0.85] mt-[2px]">
          OFF
        </span>
      </div>
    </div>
  );
}
