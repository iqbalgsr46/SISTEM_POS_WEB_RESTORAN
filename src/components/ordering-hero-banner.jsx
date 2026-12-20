"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useOrderingLanguage } from "@/lib/ordering-language";

const HERO_BANNERS = [
  {
    id: "banner-1",
    badge: "LIMITED TIME",
    badgeBg: "bg-[#FFBC0D]",
    badgeText: "text-[#180A04]",
    headlineWhite: "Big Flavor.",
    headlineAccent: "Bigger Deals.",
    headlineAccentColor: "text-[#FFBC0D]",
    headlineDesktopGradient: "lg:bg-gradient-to-r lg:from-[#FFE270] lg:via-[#FFBC0D] lg:to-[#FF8A00] lg:bg-clip-text lg:text-transparent",
    description: "Enjoy iconic meals at amazing prices!",
    desktopGradient: "lg:from-[#1D0B04] lg:via-[#4A1708] lg:to-[#8C2D0C]",
    wavePrimary: "rgba(255, 188, 13, 0.14)",
    waveSecondary: "rgba(234, 88, 12, 0.24)",
    watermark: "COMBO",
    buttonText: "Order Now",
    buttonBg: "bg-[#FFBC0D] hover:bg-[#FFD400]",
    buttonShadow: "shadow-[0_6px_18px_rgba(255,188,13,0.32)]",
    buttonTextColor: "text-gray-950",
    buttonArrowColor: "text-gray-950",
    image: "/images/mie-elon-musk-combo-nobg.png",
    imageAlt: "Paket Kombo Mie Elon Musk",
    spotlightGradient:
      "radial-gradient(circle, rgba(255, 145, 20, 0.42) 0%, rgba(255, 107, 0, 0.16) 48%, rgba(255, 107, 0, 0) 74%)",
    itemId: "combat-a",
  },
  {
    id: "banner-2",
    badge: "EXTRA SPICY",
    badgeBg: "bg-[#FFBC0D]",
    badgeText: "text-[#180A04]",
    headlineWhite: "Level Pedas.",
    headlineAccent: "Nendang Puas.",
    headlineAccentColor: "text-[#FFBC0D]",
    headlineDesktopGradient: "lg:bg-gradient-to-r lg:from-[#FFE270] lg:via-[#FF9E00] lg:to-[#FF4D00] lg:bg-clip-text lg:text-transparent",
    description: "Sensasi mie pedas gurih Tesla Reactor dengan racikan bumbu khas Elon Musk!",
    desktopGradient: "lg:from-[#1E0804] lg:via-[#5E1409] lg:to-[#A6220E]",
    wavePrimary: "rgba(251, 146, 60, 0.16)",
    waveSecondary: "rgba(220, 38, 38, 0.24)",
    watermark: "PEDAS",
    buttonText: "Order Now",
    buttonBg: "bg-[#FFBC0D] hover:bg-[#FFD400]",
    buttonShadow: "shadow-[0_6px_18px_rgba(255,188,13,0.32)]",
    buttonTextColor: "text-gray-950",
    buttonArrowColor: "text-gray-950",
    image: "/images/menu/tesla-reactor-hero.png",
    imageAlt: "Tesla Reactor Mie Elon Musk",
    spotlightGradient:
      "radial-gradient(circle, rgba(255, 110, 20, 0.44) 0%, rgba(220, 38, 38, 0.16) 48%, rgba(255, 107, 0, 0) 74%)",
    itemId: "tesla-reactor",
  },
  {
    id: "banner-3",
    badge: "CHEESY CRUNCH",
    badgeBg: "bg-[#FFBC0D]",
    badgeText: "text-[#180A04]",
    headlineWhite: "Crispy Bite.",
    headlineAccent: "Melty Cheese.",
    headlineAccentColor: "text-[#FFBC0D]",
    headlineDesktopGradient: "lg:bg-gradient-to-r lg:from-[#FFF099] lg:via-[#FFBC0D] lg:to-[#F59E0B] lg:bg-clip-text lg:text-transparent",
    description: "Kelezatan Fusion Cheese Bites renyah keemasan isi keju lumer bikin nagih!",
    desktopGradient: "lg:from-[#1F0D04] lg:via-[#542407] lg:to-[#9C4808]",
    wavePrimary: "rgba(253, 224, 71, 0.16)",
    waveSecondary: "rgba(245, 158, 11, 0.24)",
    watermark: "CRISPY",
    buttonText: "Order Now",
    buttonBg: "bg-[#FFBC0D] hover:bg-[#FFD400]",
    buttonShadow: "shadow-[0_6px_18px_rgba(255,188,13,0.32)]",
    buttonTextColor: "text-gray-950",
    buttonArrowColor: "text-gray-950",
    image: "/images/menu/fusion-cheese-bites-hero.png",
    imageAlt: "Fusion Cheese Bites Elon Musk",
    spotlightGradient:
      "radial-gradient(circle, rgba(255, 188, 13, 0.40) 0%, rgba(245, 158, 11, 0.16) 48%, rgba(255, 107, 0, 0) 74%)",
    itemId: "fusion-cheese-bites",
  },
];

// Sorotan keunggulan di tepi bawah carousel desktop (tanpa stroke & tanpa emoji)
const DESKTOP_TRUST_ITEMS = [
  "Fresh Dimasak Langsung",
  "Racikan Bumbu Khas Elon Musk",
  "Cepat, Praktis & Higienis",
];

// Dua promo banner samping bertumpuk dengan palet nyambung:
// 1. Chili Spice -> Sunset Tangerine (menyambung dengan aksen hangat carousel kiri)
// 2. Honey Amber -> Golden Cream dengan percikan Cyan lembut untuk Starlink Blue (menyambung dengan Navbar & Offer bawah)
const SIDE_BANNERS = [
  {
    id: "side-1",
    itemId: "full-stack",
    bgClass: "bg-gradient-to-br from-[#A61C14] via-[#C23B12] to-[#EA580C]",
    waveTop: "rgba(255, 212, 0, 0.16)",
    waveBottom: "rgba(69, 10, 10, 0.22)",
    glowColor: "radial-gradient(circle, rgba(255, 224, 102, 0.42) 0%, rgba(255, 188, 13, 0) 70%)",
    orbClass: "bg-amber-300/20",
    watermark: "01",
    badge: "100% ORI",
    badgeClass: "bg-[#FFD400] text-[#1D0B04]",
    title: "Full Stack",
    titleClass: "text-white",
    subtitle: "Mie Komplit Spesial Developer",
    subtitleClass: "text-amber-50/90",
    pills: [{ text: "BEST SELLER", className: "bg-black/25 text-amber-200" }],
    ctaColor: "text-[#FFE066]",
    image: "/images/menu/full-stack.png",
    imageAlt: "Full Stack Mie Komplit Spesial",
    imageSizeClass: "w-[132px] h-[116px]",
  },
  {
    id: "side-2",
    itemId: "starlink-blue",
    bgClass: "bg-gradient-to-br from-[#FFD400] via-[#FFB800] to-[#F59E0B]",
    waveTop: "rgba(255, 255, 255, 0.38)",
    waveBottom: "rgba(14, 165, 233, 0.24)",
    glowColor: "radial-gradient(circle, rgba(56, 189, 248, 0.46) 0%, rgba(14, 165, 233, 0) 70%)",
    orbClass: "bg-sky-400/25",
    watermark: "02",
    badge: "FAVORIT DINGIN",
    badgeClass: "bg-[#0369A1] text-white",
    title: "Starlink Blue",
    titleClass: "text-[#1D0B04]",
    subtitle: "Soda Lemon Biru Segar",
    subtitleClass: "text-[#5C2D0C]/90",
    pills: [{ text: "SEGER NYESS", className: "bg-white/80 text-[#0369A1]" }],
    ctaColor: "text-[#1D0B04]",
    image: "/images/menu/starlink-blue.png",
    imageAlt: "Starlink Blue Minuman Segar",
    imageSizeClass: "w-[106px] h-[116px]",
  },
];

const EXTENDED_BANNERS = [
  HERO_BANNERS[HERO_BANNERS.length - 1], // Clone Banner 3 (index 0)
  ...HERO_BANNERS,                       // Banners asli (index 1, 2, 3)
  HERO_BANNERS[0],                       // Clone Banner 1 (index 4)
];

/**
 * Hero Promo Banner:
 * - Layar HP (< 1024px): Carousel tunggal penuh persis desain eksisting.
 * - Layar Laptop (>= 1024px): Tata letak Shopee borderless dengan kombinasi warna hangat selaras
 *   (Espresso-Tembaga + Cabai-Jeruk + Madu-Emas) dan gelombang kurva SVG.
 */
export default function OrderingHeroBanner({ allItems = [], onSelectProduct, initialSlideParam = null }) {
  const { copy } = useOrderingLanguage();
  const h = copy.hero;
  const initialSlide = initialSlideParam !== null ? (Number(initialSlideParam) % HERO_BANNERS.length) + 1 : 1;
  const [currentSlide, setCurrentSlide] = useState(initialSlide);
  const [isTransitioning, setIsTransitioning] = useState(true);
  const isBannerPausedRef = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStartXRef = useRef(0);
  const dragStartYRef = useRef(0);
  const isTouchActiveRef = useRef(false);
  const isDirectionDecidedRef = useRef(false);
  const isScrollingVerticallyRef = useRef(false);
  const dragStartTimeRef = useRef(0);
  const hasDraggedRef = useRef(false);
  const bannerContainerRef = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => {
      if (isBannerPausedRef.current || isDragging) return;
      setIsTransitioning(true);
      setCurrentSlide((prev) => (prev >= EXTENDED_BANNERS.length - 1 ? 1 : prev + 1));
    }, 6500);
    return () => clearInterval(timer);
  }, [isDragging]);

  useEffect(() => {
    if (!isTransitioning) {
      const rId = requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setIsTransitioning(true);
        });
      });
      return () => cancelAnimationFrame(rId);
    }
  }, [isTransitioning]);

  const handleTransitionEnd = () => {
    if (currentSlide >= EXTENDED_BANNERS.length - 1) {
      setIsTransitioning(false);
      setCurrentSlide(1);
    } else if (currentSlide <= 0) {
      setIsTransitioning(false);
      setCurrentSlide(HERO_BANNERS.length);
    }
  };

  const handleDragStart = (clientX, clientY) => {
    dragStartXRef.current = clientX;
    dragStartYRef.current = clientY;
    dragStartTimeRef.current = Date.now();
    isTouchActiveRef.current = true;
    isDirectionDecidedRef.current = false;
    isScrollingVerticallyRef.current = false;
    hasDraggedRef.current = false;
    isBannerPausedRef.current = true;
  };

  const handleDragMove = (clientX, clientY, e) => {
    if (!isTouchActiveRef.current) return;

    const deltaX = clientX - dragStartXRef.current;
    const deltaY = clientY - dragStartYRef.current;

    if (!isDirectionDecidedRef.current) {
      if (Math.abs(deltaY) > 8 && Math.abs(deltaY) > Math.abs(deltaX)) {
        isScrollingVerticallyRef.current = true;
        isDirectionDecidedRef.current = true;
        return;
      }
      if (Math.abs(deltaX) > 8 && Math.abs(deltaX) > Math.abs(deltaY)) {
        isScrollingVerticallyRef.current = false;
        isDirectionDecidedRef.current = true;
        setIsDragging(true);
        setIsTransitioning(false);
      }
    }

    if (isScrollingVerticallyRef.current) return;

    if (Math.abs(deltaX) > 8) {
      hasDraggedRef.current = true;
      if (e && e.cancelable && e.preventDefault) {
        e.preventDefault();
      }
    }

    setDragOffset(deltaX);
  };

  const handleDragEnd = () => {
    if (!isTouchActiveRef.current) return;
    isTouchActiveRef.current = false;

    if (isDragging) {
      const deltaTime = Math.max(Date.now() - dragStartTimeRef.current, 1);
      const velocity = Math.abs(dragOffset) / deltaTime;
      const containerWidth = bannerContainerRef.current?.offsetWidth || 380;
      const swipeThreshold = Math.min(containerWidth * 0.16, 50);

      setIsDragging(false);
      setIsTransitioning(true);
      setDragOffset(0);

      if (Math.abs(dragOffset) > swipeThreshold || velocity > 0.28) {
        if (dragOffset < 0) {
          setCurrentSlide((prev) => prev + 1);
        } else {
          setCurrentSlide((prev) => prev - 1);
        }
      }
    }

    setTimeout(() => {
      hasDraggedRef.current = false;
    }, 150);

    isBannerPausedRef.current = false;
  };

  useEffect(() => {
    const handleGlobalMouseUp = () => {
      if (isTouchActiveRef.current) {
        handleDragEnd();
      }
    };
    window.addEventListener("mouseup", handleGlobalMouseUp);
    return () => window.removeEventListener("mouseup", handleGlobalMouseUp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDragging, dragOffset, currentSlide]);

  const goToDot = (dotIndex) => {
    setIsTransitioning(true);
    setCurrentSlide(dotIndex + 1);
  };

  const stepSlide = (delta) => {
    setIsTransitioning(true);
    setCurrentSlide((prev) => {
      const next = prev + delta;
      if (next > EXTENDED_BANNERS.length - 1) return 1;
      if (next < 0) return HERO_BANNERS.length;
      return next;
    });
  };

  const openBannerItem = (itemId) => {
    if (!onSelectProduct || allItems.length === 0) return;
    const target =
      allItems.find(
        (i) => i.id === itemId || i.id.endsWith(`-${itemId}`) || i.id.includes(itemId)
      ) || allItems[0];
    if (target) onSelectProduct(target);
  };

  const activeDotIndex =
    ((currentSlide - 1) % HERO_BANNERS.length + HERO_BANNERS.length) % HERO_BANNERS.length;

  return (
    <div
      data-ordering="hero"
      className="mt-3 rounded-[24px] overflow-hidden shadow-xl bg-[#120502]"
    >
      {/* 1. CAROUSEL UTAMA */}
      <div
        ref={bannerContainerRef}
        data-ordering="hero-carousel"
        className={`relative select-none bg-[#120502] touch-pan-y group/carousel ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
        onMouseEnter={() => {
          isBannerPausedRef.current = true;
        }}
        onMouseLeave={() => {
          if (isTouchActiveRef.current) {
            handleDragEnd();
          }
          isBannerPausedRef.current = false;
        }}
        onTouchStart={(e) => handleDragStart(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchMove={(e) => handleDragMove(e.touches[0].clientX, e.touches[0].clientY, e)}
        onTouchEnd={handleDragEnd}
        onTouchCancel={handleDragEnd}
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          handleDragStart(e.clientX, e.clientY);
        }}
        onMouseMove={(e) => {
          if (isTouchActiveRef.current) {
            handleDragMove(e.clientX, e.clientY, e);
          }
        }}
        onMouseUp={handleDragEnd}
      >
        <div
          onTransitionEnd={handleTransitionEnd}
          className={`flex h-full will-change-transform bg-[#120502] ${
            isDragging || !isTransitioning
              ? "transition-none"
              : "transition-transform duration-[1250ms] ease-[cubic-bezier(0.45,0.05,0.15,0.99)]"
          }`}
          style={{
            transform:
              isDragging && dragOffset !== 0
                ? `translate3d(calc(-${currentSlide * 100}% + ${dragOffset}px), 0, 0)`
                : `translate3d(-${currentSlide * 100}%, 0, 0)`,
          }}
        >
          {EXTENDED_BANNERS.map((banner, index) => (
            <div
              key={`${banner.id}-${index}`}
              data-ordering="hero-slide"
              className={`w-full shrink-0 relative bg-gradient-to-b from-[#180A04] via-[#120502] to-[#0A0201] lg:bg-gradient-to-r ${banner.desktopGradient} text-white min-h-[222px] sm:min-h-[236px] flex items-center overflow-hidden pl-5 sm:pl-6 pr-0 pt-4 pb-6`}
            >
              {/* Gelombang Kurva Multi-Warna Kreatif (Khusus Layar Laptop, Tanpa Stroke) */}
              <div className="hidden lg:block absolute inset-0 pointer-events-none overflow-hidden">
                <svg
                  viewBox="0 0 800 300"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="w-full h-full"
                >
                  <path
                    d="M 420 0 C 370 110, 520 185, 450 300 L 800 300 L 800 0 Z"
                    fill={banner.waveSecondary}
                  />
                  <path
                    d="M 520 0 C 460 130, 620 200, 540 300 L 800 300 L 800 0 Z"
                    fill={banner.wavePrimary}
                  />
                </svg>
                <span
                  aria-hidden="true"
                  className="absolute left-[36%] top-[44%] -translate-y-1/2 text-[112px] font-black tracking-tighter text-amber-200/[0.05] leading-none select-none"
                >
                  {h.banners[banner.id]?.watermark || banner.watermark}
                </span>
              </div>

              {/* Warm Ambient Spotlight Effect */}
              <div
                className="absolute top-1/2 -translate-y-1/2 pointer-events-none rounded-full"
                style={{
                  right: "6%",
                  width: "240px",
                  height: "240px",
                  background: banner.spotlightGradient,
                  filter: "blur(28px)",
                }}
              />
              {/* Dark Grounding Tabletop Base */}
              <div className="absolute bottom-0 inset-x-0 h-16 bg-gradient-to-t from-black/75 via-black/30 to-transparent pointer-events-none z-10" />

              {/* Right Food Image (z-[12] — sits BELOW mobile text scrim z-[15]) */}
              <div data-ordering="hero-image" className="absolute -right-7 sm:-right-3 bottom-0 top-0 w-[64%] sm:w-[66%] flex items-center justify-end pointer-events-none z-[12]">
                <div
                  className={`relative ${
                    banner.image.endsWith(".svg")
                      ? "w-28 h-28 sm:w-32 sm:h-32"
                      : "w-[275px] h-[185px] sm:w-[325px] sm:h-[215px]"
                  } drop-shadow-[0_18px_36px_rgba(0,0,0,0.75)]`}
                >
                  <Image
                    src={banner.image}
                    alt={banner.imageAlt}
                    fill
                    priority={index === 1}
                    draggable={false}
                    className="object-contain object-right pointer-events-none select-none scale-105 sm:scale-110 origin-right"
                  />
                </div>
              </div>

              {/* Left Text Scrim on Mobile — sits ABOVE food image (z-[15]) and BELOW text (z-20) */}
              <div className="lg:hidden absolute inset-y-0 left-0 w-[68%] bg-gradient-to-r from-[#0F0703] via-[#0F0703]/85 via-55% to-transparent pointer-events-none z-[15]" />

              <div className="w-full h-full flex items-center justify-between relative z-20">
                {/* Left Text Column */}
                <div data-ordering="hero-copy" className="w-[46%] sm:w-[44%] pr-1 flex flex-col justify-center py-1 relative z-20">
                  <span
                    className={`${banner.badgeBg} ${banner.badgeText} font-bold text-[9px] sm:text-[9.5px] tracking-wider uppercase px-2 py-0.5 rounded-[4px] self-start inline-block mb-1.5 shadow-xs leading-tight`}
                    style={{
                      fontFamily:
                        '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
                    }}
                  >
                    {h.banners[banner.id]?.badge || banner.badge}
                  </span>
                  <h2
                    className="text-[16.5px] sm:text-[19px] font-bold tracking-[-0.02em] leading-[1.15] text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)] lg:drop-shadow-none whitespace-nowrap"
                    style={{
                      fontFamily:
                        '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
                    }}
                  >
                    {h.banners[banner.id]?.headlineWhite || banner.headlineWhite}
                  </h2>
                  <h3
                    className={`text-[16.5px] sm:text-[19px] font-bold tracking-[-0.02em] leading-[1.15] ${banner.headlineAccentColor} ${banner.headlineDesktopGradient} mt-0.5 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)] lg:drop-shadow-none whitespace-nowrap`}
                    style={{
                      fontFamily:
                        '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
                    }}
                  >
                    {h.banners[banner.id]?.headlineAccent || banner.headlineAccent}
                  </h3>
                  <div className="lg:flex lg:items-stretch lg:gap-2.5 lg:mt-1.5">
                    <span className="hidden lg:block w-1 rounded-full bg-gradient-to-b from-[#FFBC0D] to-[#EA580C] shrink-0" />
                    <p
                      className="text-[10px] sm:text-[10.5px] text-white/95 font-normal mt-1.5 lg:mt-0 leading-snug max-w-[132px] sm:max-w-[146px] lg:max-w-[260px] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] lg:drop-shadow-none"
                      style={{
                        fontFamily:
                          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
                      }}
                    >
                      {h.banners[banner.id]?.description || banner.description}
                    </p>
                  </div>

                  {/* Order Now Pill Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      if (hasDraggedRef.current) {
                        e.preventDefault();
                        e.stopPropagation();
                        return;
                      }
                      openBannerItem(banner.itemId);
                    }}
                    className={`mt-3 ${banner.buttonBg} ${banner.buttonTextColor || "text-gray-950"} pl-3.5 pr-1.5 py-1.5 rounded-full inline-flex items-center gap-2 ${banner.buttonShadow} active:scale-95 transition-all cursor-pointer select-none self-start group`}
                  >
                    <span
                      className={`font-semibold text-[11px] sm:text-[11.5px] ${banner.buttonTextColor || "text-gray-950"} tracking-tight`}
                      style={{
                        fontFamily:
                          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
                      }}
                    >
                      {h.cta}
                    </span>
                    <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0 group-hover:translate-x-0.5 transition-transform">
                      <ArrowRight className={`w-3 h-3 ${banner.buttonArrowColor || "text-gray-950"} stroke-[2.5]`} />
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Laptop-only hover chevrons */}
        <button
          type="button"
          aria-label={h.prevSlide}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            stepSlide(-1);
          }}
          className="hidden lg:flex items-center justify-center w-6 h-10 rounded-r-md bg-black/40 hover:bg-black/65 text-white/90 absolute left-0 top-[44%] -translate-y-1/2 z-20 opacity-0 group-hover/carousel:opacity-100 transition-opacity cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5 stroke-[2.5]" />
        </button>
        <button
          type="button"
          aria-label={h.nextSlide}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            stepSlide(1);
          }}
          className="hidden lg:flex items-center justify-center w-6 h-10 rounded-l-md bg-black/40 hover:bg-black/65 text-white/90 absolute right-0 top-[44%] -translate-y-1/2 z-20 opacity-0 group-hover/carousel:opacity-100 transition-opacity cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
        </button>

        {/* Bottom Carousel Indicator Dots */}
        <div className="absolute bottom-2 lg:bottom-[46px] inset-x-0 flex items-center justify-center gap-1.5 z-20 pointer-events-auto">
          {HERO_BANNERS.map((_, dotIndex) => (
            <button
              key={dotIndex}
              type="button"
              onClick={() => goToDot(dotIndex)}
              aria-label={`${h.goToSlide} ${dotIndex + 1}`}
              className={`h-1.5 rounded-full transition-all duration-[750ms] ease-[cubic-bezier(0.45,0.05,0.15,0.99)] cursor-pointer ${
                activeDotIndex === dotIndex
                  ? "w-6 bg-[#FFBC0D] shadow-[0_1px_4px_rgba(255,188,13,0.6)]"
                  : "w-1.5 bg-white/40 hover:bg-white/70"
              }`}
            />
          ))}
        </div>

        {/* Strip Keunggulan Bawah Borderless (Hanya Laptop >= 1024px) */}
        <div className="hidden lg:grid grid-cols-3 absolute bottom-0 inset-x-0 h-9 bg-black/40 backdrop-blur-sm z-20 pointer-events-none">
          {h.trustItems.map((label) => (
            <div key={label} className="flex items-center justify-center gap-2 px-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FFBC0D] shrink-0" />
              <span className="text-[11px] font-semibold text-amber-50/90 tracking-tight truncate">
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 2. DUA BANNER SAMPING BERTUMPUK (Borderless & Multi-Warna Selaras, Laptop >= 1024px) */}
      <div data-ordering="hero-side" className="hidden lg:flex">
        {SIDE_BANNERS.map((side) => (
          <button
            key={side.id}
            type="button"
            onClick={() => openBannerItem(side.itemId)}
            className={`relative overflow-hidden ${side.bgClass} text-left px-4 py-3 shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center justify-between cursor-pointer group select-none`}
          >
            {/* Lapisan gelombang kurva organik tanpa stroke */}
            <svg
              viewBox="0 0 400 150"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <path
                d="M 210 0 C 180 65, 270 100, 235 150 L 400 150 L 400 0 Z"
                fill={side.waveBottom}
              />
              <path
                d="M 265 0 C 240 60, 315 105, 290 150 L 400 150 L 400 0 Z"
                fill={side.waveTop}
              />
            </svg>
            <span
              aria-hidden="true"
              className="absolute left-[46%] top-1/2 -translate-y-1/2 text-[62px] font-black tracking-tighter text-white/[0.11] leading-none pointer-events-none"
            >
              {side.watermark}
            </span>

            {/* Ambient spotlight */}
            <div
              className="absolute -right-2 top-1/2 -translate-y-1/2 w-36 h-36 rounded-full pointer-events-none"
              style={{ background: side.glowColor, filter: "blur(18px)" }}
            />
            {/* Soft Fill Orb behind Dish (tanpa stroke) */}
            <div
              className={`absolute right-4 top-1/2 -translate-y-1/2 w-28 h-28 rounded-full pointer-events-none ${side.orbClass}`}
            />

            {/* Left copy */}
            <div className="relative z-10 flex flex-col justify-center min-w-0 max-w-[60%] pr-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`${side.badgeClass} font-extrabold text-[9px] tracking-wider uppercase px-2 py-[3px] rounded-[5px] inline-block leading-none shadow-xs`}
                >
                  {h.sideBanners?.[side.id]?.badge || side.badge}
                </span>
                {side.pills &&
                  side.pills.map((pill) => (
                    <span
                      key={pill.text}
                      className={`${pill.className} font-bold text-[8.5px] px-2 py-[3px] rounded-[5px] leading-none`}
                    >
                      {h.sideBanners?.[side.id]?.pill || pill.text}
                    </span>
                  ))}
              </div>
              <h4 className={`${side.titleClass} font-extrabold text-[18px] leading-tight tracking-tight mt-1.5 truncate`}>
                {side.title}
              </h4>
              {side.subtitle && (
                <p className={`${side.subtitleClass} text-[11px] font-medium leading-tight mt-0.5 truncate`}>
                  {h.sideBanners?.[side.id]?.subtitle || side.subtitle}
                </p>
              )}
              <div className={`mt-2 inline-flex items-center gap-1 text-[11px] font-bold ${side.ctaColor}`}>
                <span>{h.cta}</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform stroke-[2.5]" />
              </div>
            </div>

            {/* Right dish cutout */}
            <div
              className={`relative ${side.imageSizeClass} shrink-0 z-10 pointer-events-none flex items-center justify-center drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)] group-hover:scale-105 transition-transform duration-300`}
            >
              <Image
                src={side.image}
                alt={side.imageAlt}
                fill
                sizes="140px"
                draggable={false}
                className="object-contain object-center pointer-events-none select-none"
              />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
