"use client";

import Image from "next/image";
import { Check, CheckCircle2, ChevronRight, Flame, Receipt } from "lucide-react";
import { getOrderTrackingState } from "./order-tracking-state.mjs";
import { useOrderingLanguage } from "@/lib/ordering-language";

const TRACKING_STEPS = [
  { stage: 1, Icon: Receipt },
  { stage: 2, Icon: Flame },
  { stage: 3, Icon: CheckCircle2 },
];

/**
 * Header status pesanan aktif + kartu mode pemesanan terintegrasi.
 * - HP (< 1024px): mempertahankan layout kapsul ringkas yang sudah familiar tanpa stroke border.
 * - Laptop (>= 1024px):
 *   - Saat ada pesanan aktif: terbagi 2fr / 1fr sejajar persis dengan Hero Banner 1200px di bawahnya
 *     (Kartu Progress Tracking Espresso-Amber + Kartu Mode Honey-Gold).
 *   - Saat belum ada pesanan aktif: kartu mode full 1200px bergelombang dua-nada yang proporsional,
 *     tanpa teks pil operasional di sisi kanan.
 */
export default function OrderingModeBar({
  mode = "takeaway",
  tableNumber = "1",
  trackedOrder = null,
  onOpenTracking,
}) {
  const { lang, copy } = useOrderingLanguage();
  const m = copy.mode;
  const isDineIn = mode === "dine_in";
  const trackingState = trackedOrder ? getOrderTrackingState(trackedOrder) : null;
  const activeStage = trackingState?.stage ?? 0;
  const isCancelled = Boolean(trackingState?.cancelled);
  const isTakeawayReady = activeStage >= 3 && !isCancelled;
  const trackedModeText = trackedOrder
    ? trackedOrder.orderMode === "dine_in"
      ? `${m.tableNumber} ${trackedOrder.tableNumber}`
      : isTakeawayReady
        ? m.pickupCounter
        : ""
    : "";
  const statusSubtitle = lang === "en" ? "View order status" : "Lihat status pesanan";

  const progressRatio = isCancelled
    ? 0
    : activeStage >= 3
      ? 1
      : activeStage === 2
        ? 0.5
        : activeStage >= 1
          ? 0.1
          : 0;

  const renderModeIcon = (sizeClass = "w-4 h-4", imgSize = 16) => (
    <span className={`relative ${sizeClass} flex items-center justify-center shrink-0`}>
      <Image
        src={isDineIn ? "/images/icon-dinein-bowl.png" : "/images/icon-takeaway-bag.png"}
        alt={isDineIn ? "Dine-In" : "Takeaway"}
        width={imgSize}
        height={imgSize}
        className="w-full h-full object-contain"
      />
    </span>
  );

  return (
    <div
      data-ordering="top-status"
      className={
        trackedOrder
          ? "flex flex-col gap-2 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-[10px] lg:items-stretch"
          : "mt-1 lg:mt-0"
      }
    >
      {/* 1. ACTIVE ORDER TRACKING CARD */}
      {trackedOrder && trackingState && (
        <button
          type="button"
          data-ordering="tracked-order"
          onClick={onOpenTracking}
          className="group relative w-full text-left overflow-hidden rounded-2xl border-0 bg-white lg:bg-gradient-to-br lg:from-[#1B0903] lg:via-[#3A1708] lg:to-[#63270A] p-2.5 lg:px-5 lg:py-3.5 lg:min-h-[86px] flex items-center justify-between gap-3 cursor-pointer shadow-xs lg:shadow-[0_12px_28px_-14px_rgba(29,11,4,0.42)] active:scale-[0.99] transition-all"
        >
          {/* Kurva SVG Organik Khusus Laptop */}
          <svg
            aria-hidden="true"
            viewBox="0 0 800 120"
            preserveAspectRatio="none"
            className="hidden lg:block pointer-events-none absolute inset-0 w-full h-full"
          >
            <defs>
              <radialGradient id="trackGlowGold" cx="85%" cy="15%" r="55%">
                <stop offset="0%" stopColor="#FFD400" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#FFD400" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="800" height="120" fill="url(#trackGlowGold)" />
            <path
              d="M470,120 C560,62 675,20 800,32 L800,120 Z"
              fill="#EA580C"
              fillOpacity="0.24"
            />
            <path
              d="M555,120 C645,76 725,46 800,56 L800,120 Z"
              fill="#FFD400"
              fillOpacity="0.14"
            />
          </svg>

          {/* Kiri: Ikon + Judul Status */}
          <div className="relative z-10 flex items-center gap-2.5 lg:gap-3.5 min-w-0">
            <div
              className={`w-8 h-8 lg:w-11 lg:h-11 rounded-xl flex items-center justify-center shrink-0 ${
                isCancelled
                  ? "bg-red-50 lg:bg-red-500/20"
                  : "bg-amber-50 lg:bg-gradient-to-br lg:from-[#FFD400] lg:to-[#F59E0B] lg:shadow-[0_6px_16px_rgba(255,212,0,0.3)]"
              }`}
            >
              {activeStage >= 3 && !isCancelled ? (
                <CheckCircle2 className="w-4 h-4 lg:w-5 lg:h-5 text-emerald-600 lg:text-[#1B0903]" />
              ) : (
                <Flame
                  className={`w-4 h-4 lg:w-5 lg:h-5 ${
                    isCancelled
                      ? "text-red-500 lg:text-red-300"
                      : "text-amber-500 fill-amber-500 lg:text-[#1B0903] lg:fill-[#1B0903] animate-pulse"
                  }`}
                />
              )}
            </div>

            <div className="flex flex-col min-w-0">
              <span className="hidden lg:inline-block text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#FFD400] leading-none mb-1">
                Pesanan Aktif
              </span>
              <span className="text-xs lg:text-[15px] font-semibold lg:font-extrabold text-gray-900 lg:text-white leading-tight truncate">
                {trackingState.title}
              </span>
              <span className="text-[10.5px] lg:text-[11.5px] text-gray-500 lg:text-amber-100/80 font-normal truncate mt-0.5">
                {trackedModeText ? `${trackedModeText} • ${statusSubtitle}` : statusSubtitle}
              </span>
            </div>
          </div>

          {/* Tengah: Progress Track 3 Tahap Khusus Laptop */}
          {!isCancelled && (
            <div className="relative z-10 hidden lg:flex flex-col justify-center w-[185px] xl:w-[225px] shrink-0">
              <div className="relative flex items-center justify-between">
                <div className="absolute left-3 right-3 top-[12px] h-[3px] rounded-full bg-white/15" />
                <div
                  className="absolute left-3 top-[12px] h-[3px] rounded-full bg-gradient-to-r from-[#FFD400] to-[#FB923C] transition-all duration-300"
                  style={{ width: `calc((100% - 24px) * ${progressRatio})` }}
                />
                {TRACKING_STEPS.map(({ stage, Icon }) => {
                  const label = m.steps[stage];
                  const done = activeStage > stage;
                  const current = activeStage === stage;
                  return (
                    <div key={stage} className="relative z-10 flex flex-col items-center gap-1">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                          done || current
                            ? "bg-[#FFD400] text-[#1B0903] shadow-[0_0_0_3px_rgba(255,212,0,0.22)]"
                            : "bg-[#2C1207] text-amber-100/45"
                        }`}
                      >
                        {done ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3 h-3" />}
                      </span>
                      <span
                        className={`text-[10px] leading-none whitespace-nowrap ${
                          done || current ? "font-bold text-[#FFEAA7]" : "font-medium text-white/45"
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Kanan: Aksi Lihat */}
          <div className="relative z-10 flex items-center gap-1 text-gray-900 lg:bg-[#FFD400] lg:group-hover:bg-[#FFE14D] lg:text-[#1B0903] lg:px-3.5 lg:py-2 lg:rounded-full text-xs font-medium lg:font-extrabold shrink-0 transition-colors">
            <span>{m.viewAction}</span>
            <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </div>
        </button>
      )}

      {/* 2. ORDER MODE CARD / BAR (Tanpa border stroke & tanpa teks pil operasional) */}
      <div
        data-ordering="mode"
        className="bg-gray-200/50 lg:bg-transparent p-1 lg:p-0 rounded-2xl flex items-center select-none shadow-2xs lg:shadow-none"
      >
        <div
          className={`relative w-full overflow-hidden flex items-center justify-center lg:justify-between gap-2 lg:gap-4 border-0 transition-all ${
            trackedOrder
              ? "bg-white lg:bg-gradient-to-br lg:from-[#FFF6D6] lg:via-[#FFE27A] lg:to-[#FFD028] text-gray-950 py-2 lg:py-3.5 px-3.5 lg:px-4 xl:px-5 rounded-xl lg:rounded-2xl lg:h-full lg:min-h-[86px] text-xs shadow-xs lg:shadow-[0_12px_26px_-14px_rgba(180,83,9,0.28)]"
              : "bg-white lg:bg-gradient-to-r lg:from-[#FFF9E6] lg:via-[#FFF0B5] lg:to-[#FFE27A] text-gray-950 py-2 lg:py-3.5 px-3.5 lg:px-6 rounded-xl lg:rounded-2xl lg:min-h-[76px] text-xs shadow-xs lg:shadow-[0_12px_28px_-14px_rgba(180,83,9,0.2)]"
          }`}
        >
          {/* Dekorasi Gelombang SVG Laptop (mode standalone 1200px) */}
          {!trackedOrder && (
            <svg
              aria-hidden="true"
              viewBox="0 0 1200 100"
              preserveAspectRatio="none"
              className="hidden lg:block pointer-events-none absolute inset-0 w-full h-full"
            >
              <defs>
                <linearGradient id="modeEspressoWave" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#3B1607" />
                  <stop offset="100%" stopColor="#1B0903" />
                </linearGradient>
              </defs>
              <path
                d="M720,100 C815,38 925,6 1055,10 L1200,10 L1200,100 Z"
                fill="#EA580C"
                fillOpacity="0.16"
              />
              <path
                d="M775,100 C870,42 965,12 1095,0 L1200,0 L1200,100 Z"
                fill="url(#modeEspressoWave)"
              />
              <path
                d="M840,100 C925,52 1020,24 1200,18 L1200,100 Z"
                fill="#FFD400"
                fillOpacity="0.1"
              />
            </svg>
          )}

          {/* Dekorasi Gelombang SVG Laptop (mode compact kanan 1fr saat ada pesanan aktif) */}
          {trackedOrder && (
            <svg
              aria-hidden="true"
              viewBox="0 0 400 100"
              preserveAspectRatio="none"
              className="hidden lg:block pointer-events-none absolute inset-0 w-full h-full"
            >
              <path
                d="M235,100 C290,56 340,22 400,16 L400,100 Z"
                fill="#FFFFFF"
                fillOpacity="0.34"
              />
              <circle cx="370" cy="24" r="46" fill="#EA580C" fillOpacity="0.1" />
            </svg>
          )}

          {/* Identitas Mode Layanan */}
          <div className="relative z-10 flex items-center justify-center lg:justify-start gap-2 lg:gap-3 xl:gap-4 min-w-0">
            {/* Mobile Compact Icon */}
            <span className="flex lg:hidden items-center justify-center">
              {renderModeIcon("w-4 h-4", 16)}
            </span>

            {/* Laptop Elevated Icon Pedestal */}
            <span
              className={`hidden lg:flex items-center justify-center rounded-2xl shrink-0 ${
                trackedOrder
                  ? "w-11 h-11 bg-white shadow-[0_6px_16px_rgba(122,52,8,0.14)]"
                  : "w-12 h-12 bg-gradient-to-br from-[#FFD400] to-[#F59E0B] p-1.5 shadow-[0_8px_18px_rgba(245,158,11,0.28)]"
              }`}
            >
              <span
                className={
                  trackedOrder
                    ? "flex items-center justify-center"
                    : "w-full h-full rounded-xl bg-white flex items-center justify-center"
                }
              >
                {renderModeIcon("w-6 h-6", 24)}
              </span>
            </span>

            {/* Mobile Single-Line Text (Preserved Phone Layout) */}
            <div className="flex lg:hidden items-center gap-2 font-bold">
              <span className="font-bold text-gray-950 whitespace-nowrap">
                {isDineIn ? m.dineIn : m.takeaway}
              </span>
              <span className="text-gray-300 font-normal shrink-0">•</span>
              <span className={`${isDineIn ? "text-gray-950" : "text-amber-700"} font-bold whitespace-nowrap`}>
                {isDineIn ? `${m.table} ${tableNumber}` : m.pickupCounter}
              </span>
            </div>

            {/* Laptop Creative Multi-Tone Readout */}
            <div className="hidden lg:flex flex-col min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9A3412] leading-none mb-1.5">
                {m.heading}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[15px] xl:text-[16px] font-black text-[#1B0903] tracking-tight whitespace-nowrap">
                  {isDineIn ? m.dineIn : m.takeaway}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C] shrink-0" />
                <span className="inline-flex items-center px-2.5 xl:px-3 py-0.5 rounded-full bg-[#1B0903] text-[#FFD400] text-[11px] xl:text-[12px] font-bold whitespace-nowrap shadow-xs">
                  {isDineIn ? `${m.table} ${tableNumber}` : m.pickupCounter}
                </span>
              </div>
            </div>
          </div>

          {/* Kanan Laptop: Emblem Kuliner Grafis Murni Tanpa Teks Pil Tambahan */}
          {!trackedOrder && (
            <div className="relative z-10 hidden lg:flex items-center gap-4 pr-1 shrink-0" aria-hidden="true">
              <div className="flex items-center gap-1.5 opacity-85">
                <span className="w-2 h-2 rounded-full bg-[#FFD400]" />
                <span className="w-7 h-1.5 rounded-full bg-[#EA580C]" />
                <span className="w-3 h-1.5 rounded-full bg-[#FFD400]/75" />
              </div>
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FFD400] via-[#F59E0B] to-[#EA580C] p-1 shadow-[0_8px_18px_rgba(255,212,0,0.24)] flex items-center justify-center">
                <div className="w-full h-full rounded-xl bg-[#1B0903] flex items-center justify-center">
                  <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
                    <path
                      d="M11 8C11 6.5 12.5 5.5 12.5 4M18 8C18 6 19.5 5 19.5 3M25 8C25 6.5 26.5 5.5 26.5 4"
                      fill="none"
                    />
                    <path
                      d="M12.2 6.5C11.2 8.2 12.8 9.6 11.8 11.4H13.4C14.4 9.6 12.8 8.2 13.8 6.5H12.2ZM17.6 5.5C16.6 7.5 18.4 9.2 17.2 11.4H18.9C20.1 9.2 18.3 7.5 19.3 5.5H17.6ZM23 6.5C22 8.2 23.6 9.6 22.6 11.4H24.2C25.2 9.6 23.6 8.2 24.6 6.5H23Z"
                      fill="#FFD400"
                    />
                    <path
                      d="M6.5 15.5C6.5 14.95 6.95 14.5 7.5 14.5H28.5C29.05 14.5 29.5 14.95 29.5 15.5C29.5 22.1 24.4 27 18 27C11.6 27 6.5 22.1 6.5 15.5Z"
                      fill="#FFD400"
                    />
                    <path
                      d="M9.5 17H26.5C26 20.8 22.4 24 18 24C13.6 24 10 20.8 9.5 17Z"
                      fill="#EA580C"
                      fillOpacity="0.45"
                    />
                    <rect x="13" y="28" width="10" height="2.4" rx="1.2" fill="#FDE68A" />
                  </svg>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
