"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getLandingCopy } from "@/lib/landing-language.mjs";

const VISIBLE_CARDS = 3;

export function StoryCommunitySection({ lang = "id" }) {
  const t = getLandingCopy(lang).stories;
  const items = t.items || [];
  const maxStop = Math.max(0, items.length - VISIBLE_CARDS);

  const trackRef = useRef(null);
  const cardRefs = useRef([]);
  const dragStateRef = useRef({ active: false, moved: false, startX: 0, startScroll: 0 });
  const [activeStop, setActiveStop] = useState(0);

  const getStepWidth = useCallback(() => {
    const first = cardRefs.current[0];
    const second = cardRefs.current[1];
    if (first && second) {
      return Math.max(1, second.offsetLeft - first.offsetLeft);
    }
    const track = trackRef.current;
    if (!track) return 1;
    return Math.max(1, track.clientWidth / VISIBLE_CARDS);
  }, []);

  const syncActiveStop = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const step = getStepWidth();
    const raw = Math.round(track.scrollLeft / step);
    setActiveStop(Math.max(0, Math.min(maxStop, raw)));
  }, [getStepWidth, maxStop]);

  useEffect(() => {
    const onResize = () => syncActiveStop();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [syncActiveStop]);

  const scrollToStop = useCallback(
    (targetStop) => {
      const track = trackRef.current;
      if (!track) return;
      const clamped = Math.max(0, Math.min(maxStop, targetStop));
      const step = getStepWidth();
      track.scrollTo({
        left: clamped * step,
        behavior: "smooth",
      });
      setActiveStop(clamped);
    },
    [getStepWidth, maxStop]
  );

  const scrollByCard = useCallback(
    (delta) => {
      scrollToStop(activeStop + delta);
    },
    [activeStop, scrollToStop]
  );

  const handlePointerDown = (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const track = trackRef.current;
    if (!track) return;
    dragStateRef.current = {
      active: true,
      moved: false,
      startX: event.clientX,
      startScroll: track.scrollLeft,
    };
    track.style.scrollBehavior = "auto";
    track.style.scrollSnapType = "none";
  };

  const handlePointerMove = (event) => {
    const drag = dragStateRef.current;
    const track = trackRef.current;
    if (!drag.active || !track) return;
    const dx = event.clientX - drag.startX;
    if (Math.abs(dx) > 4) {
      drag.moved = true;
    }
    track.scrollLeft = drag.startScroll - dx;
  };

  const finishDrag = () => {
    const drag = dragStateRef.current;
    const track = trackRef.current;
    if (!drag.active || !track) return;
    drag.active = false;
    track.style.scrollBehavior = "";
    track.style.scrollSnapType = "";
    const step = getStepWidth();
    const target = Math.max(0, Math.min(maxStop, Math.round(track.scrollLeft / step)));
    track.scrollTo({ left: target * step, behavior: "smooth" });
    setActiveStop(target);
  };

  const handleKeyDown = (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollByCard(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollByCard(1);
    }
  };

  const centerIndex = Math.min(items.length - 1, activeStop + 1);

  return (
    <section
      id="stories"
      className="relative w-full pt-8 sm:pt-10 md:pt-12 pb-10 sm:pb-12 md:pb-14 overflow-visible"
    >
      <div className="relative max-w-5xl mx-auto px-4 sm:px-6">
        {/* Doodle Kentang Goreng (French Fries) */}
        <div
          className="absolute -left-2 sm:left-2 md:left-6 -top-6 sm:-top-8 md:-top-10 w-16 sm:w-22 md:w-28 pointer-events-none z-10 select-none text-neutral-900/80"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 100 120"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-full h-full transform -rotate-12"
          >
            <path d="M 20 50 L 30 110 L 70 110 L 80 50 Z" />
            <path d="M 20 50 C 35 60, 65 60, 80 50" />
            <rect x="25" y="20" width="8" height="35" rx="1.5" />
            <rect x="36" y="10" width="8" height="45" rx="1.5" />
            <rect x="47" y="5" width="8" height="50" rx="1.5" />
            <rect x="58" y="12" width="8" height="42" rx="1.5" />
            <rect x="68" y="25" width="8" height="30" rx="1.5" />
          </svg>
        </div>

        {/* Doodle Taco / Food Wrap di Kanan Bawah */}
        <div
          className="absolute -right-4 sm:-right-0 md:right-2 -bottom-16 sm:-bottom-12 md:-bottom-10 w-24 sm:w-32 md:w-40 pointer-events-none z-0 text-neutral-900/80 select-none"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 120 100"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-full h-full transform rotate-6"
          >
            <path d="M 15 80 C 15 30, 95 25, 105 80" strokeWidth="2.8" />
            <path d="M 15 80 C 25 85, 95 85, 105 80" strokeWidth="2.8" />
            <path d="M 22 70 Q 30 50, 42 65 T 62 60 T 82 66 T 98 72" strokeWidth="2.2" />
            <path d="M 28 60 Q 40 40, 52 52 T 74 48 T 92 56" strokeWidth="2.2" />
            <circle cx="48" cy="62" r="2" fill="currentColor" />
            <circle cx="68" cy="58" r="2" fill="currentColor" />
            <circle cx="80" cy="64" r="2" fill="currentColor" />
          </svg>
        </div>

        {/* Headline Monumental Mie Elon Musk */}
        <div className="text-center select-none mb-5 sm:mb-8 md:mb-10">
          <h2
            style={{ fontFamily: "var(--font-fredoka), 'Fredoka', cursive, sans-serif" }}
            className="font-black text-2xl min-[360px]:text-3xl sm:text-3xl md:text-4xl lg:text-[42px] uppercase text-black tracking-tight leading-[0.98]"
          >
            {t.line1}
            <br />
            {t.line2}
          </h2>
        </div>

        {/* Karousel 6 Foto Sajian Menu Asli Mie Elon Musk (Scroll Kiri & Kanan, 3 Tampil Sekaligus) */}
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label={t.carouselLabel}
          className="relative w-full max-w-[356px] min-[400px]:max-w-[392px] sm:max-w-[540px] md:max-w-[630px] lg:max-w-[700px] mx-auto select-none"
        >
          {/* Tombol Scroll Kiri */}
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            disabled={activeStop <= 0}
            aria-label={t.prevLabel}
            className="absolute left-0 sm:-left-11 md:-left-12 top-1/2 -translate-y-1/2 z-30 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-neutral-900/90 text-[#FFC903] shadow-md transition-all hover:scale-105 hover:bg-black active:scale-95 disabled:opacity-25 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </button>

          {/* Tombol Scroll Kanan */}
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            disabled={activeStop >= maxStop}
            aria-label={t.nextLabel}
            className="absolute right-0 sm:-right-11 md:-right-12 top-1/2 -translate-y-1/2 z-30 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-neutral-900/90 text-[#FFC903] shadow-md transition-all hover:scale-105 hover:bg-black active:scale-95 disabled:opacity-25 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </button>

          {/* Track Horizontal Scrollable */}
          <div
            ref={trackRef}
            tabIndex={0}
            onScroll={syncActiveStop}
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onPointerLeave={finishDrag}
            className="flex items-center gap-2.5 sm:gap-4 md:gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar touch-pan-x px-3 sm:px-5 scroll-px-3 sm:scroll-px-5 py-6 sm:py-8 cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-black rounded-2xl"
          >
            {items.map((item, idx) => {
              const isCenter = idx === centerIndex;
              const isLeft = idx < centerIndex;
              const tiltClass = isCenter
                ? "scale-[1.06] sm:scale-[1.08] -translate-y-1.5 sm:-translate-y-2 z-20 hover:scale-[1.10]"
                : isLeft
                ? "-rotate-[3.5deg] sm:-rotate-[4.2deg] translate-y-2 sm:translate-y-3 hover:rotate-0 hover:scale-105 z-10"
                : "rotate-[3.5deg] sm:rotate-[4.2deg] translate-y-2 sm:translate-y-3 hover:rotate-0 hover:scale-105 z-10";

              return (
                <div
                  key={item.image}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  onClick={() => {
                    if (dragStateRef.current.moved) return;
                    if (idx < centerIndex && activeStop > 0) scrollByCard(-1);
                    else if (idx > centerIndex && activeStop < maxStop) scrollByCard(1);
                  }}
                  className={`w-[calc((100%-20px)/3)] sm:w-[calc((100%-32px)/3)] md:w-[calc((100%-40px)/3)] shrink-0 snap-start transition-all duration-300 cursor-pointer ${tiltClass}`}
                >
                  <div
                    className={`relative aspect-[3/4.25] w-full rounded-2xl sm:rounded-3xl overflow-hidden bg-neutral-900 border border-black/10 ${
                      isCenter ? "shadow-2xl shadow-black/25" : "shadow-xl shadow-black/15"
                    }`}
                  >
                    <Image
                      src={item.image}
                      alt={item.alt}
                      fill
                      draggable={false}
                      className="object-cover select-none"
                      sizes="(max-width: 640px) 33vw, 260px"
                      priority={idx < 3}
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />
                    <span className="pointer-events-none absolute bottom-2 left-2 right-8 sm:bottom-3 sm:left-3 sm:right-10 truncate text-[8.5px] sm:text-[10.5px] font-bold text-white drop-shadow-sm">
                      {item.title}
                    </span>

                    {isCenter && (
                      <div className="absolute bottom-2 right-2 sm:bottom-3 sm:right-3 z-20 pointer-events-none">
                        <div className="w-4 h-4 sm:w-6 sm:h-6 flex items-center justify-center text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-4 h-4 sm:w-5 sm:h-5"
                          >
                            <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                            <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" strokeWidth="3" />
                          </svg>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 4 Dots Indikator Pagination Interaktif */}
          <div className="mt-2 sm:mt-4 flex items-center justify-center gap-1.5 sm:gap-2">
            {Array.from({ length: maxStop + 1 }, (_, stopIdx) => {
              const active = activeStop === stopIdx;
              return (
                <button
                  key={stopIdx}
                  type="button"
                  aria-label={`${t.dotLabelPrefix} ${stopIdx + 1}`}
                  aria-pressed={active}
                  onClick={() => scrollToStop(stopIdx)}
                  className={`h-1.5 sm:h-2 rounded-full transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black ${
                    active
                      ? "w-5 sm:w-7 bg-black"
                      : "w-2 sm:w-2.5 bg-neutral-900/35 hover:bg-neutral-900/65"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
