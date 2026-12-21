"use client";

import React from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { MarqueeBanner } from "@/components/layout/marquee-banner";
import { SiteFooter } from "@/components/layout/site-footer";
import { HeroSection } from "@/features/home/components/hero-section";
import { FeaturedShowcaseSection } from "@/features/home/components/featured-showcase-section";
import { IndulgenceComboSection } from "@/features/home/components/indulgence-combo-section";
import { StoryCommunitySection } from "@/features/home/components/story-community-section";
import { useOrderingLanguage } from "@/lib/ordering-language";
import { getLandingCopy } from "@/lib/landing-language.mjs";

export default function HomePage() {
  const { lang } = useOrderingLanguage();
  const t = getLandingCopy(lang);

  return (
    <main className="min-h-screen flex flex-col bg-elon-yellow relative scrollbar-yellow">
      {/* 1. Header / Navbar Sticky */}
      <SiteHeader />

      {/* Wrapper overflow-x-clip agar marquee miring tidak menimbulkan horizontal scroll */}
      <div className="relative w-full flex flex-col overflow-x-clip">

      {/* 2. Hero Section: Kubah garis HANYA berisi doodle merah. Headline dan foto piring mie di luar garis */}
      <HeroSection lang={lang} />

      {/* 3. Area Bodi & Footer */}
      <div className="relative w-full flex flex-col">

        {/* 3.1 Running Marquee Ticker 1 Miring & Bergambar Mie Elon Musk */}
        <div className="relative z-20 -mt-6 min-[400px]:-mt-8 sm:-mt-10 md:-mt-12 lg:-mt-14 mb-2 sm:mb-4">
          <MarqueeBanner
            items={t.marqueeTop}
            speed="normal"
            tilt={true}
            imageSrc="/images/menu/full-stack.png"
          />
        </div>

        {/* 3.2 Featured 3-Column Showcase Cards */}
        <div className="relative z-10">
          <FeaturedShowcaseSection lang={lang} />
        </div>

        {/* 3.3 Indulgence Combo Section */}
        <div className="relative z-10">
          <IndulgenceComboSection lang={lang} />
        </div>

        {/* 3.4 Running Marquee Ticker 2 (Reverse Direction) Miring Berlawanan */}
        <div className="relative z-20 -mt-6 sm:-mt-8 md:-mt-10 mb-4 sm:mb-6">
          <MarqueeBanner
            items={t.marqueeBottom}
            reverse={true}
            speed="slow"
            tilt={true}
            tiltReverse={true}
            imageSrc="/images/menu/full-stack.png"
            className="bg-neutral-950"
          />
        </div>

        {/* 3.5 Story Community Section */}
        <div className="relative z-10">
          <StoryCommunitySection lang={lang} />
        </div>

        {/* 3.6 Mega Footer */}
        <div className="relative z-10 w-[340px] sm:w-[540px] md:w-[720px] lg:w-[860px] mx-auto border-b-[1.5px] border-orange-500/40">
          <SiteFooter lang={lang} />
        </div>
      </div>

      {/* 4. Sub-footer Copyright */}
      <div className="relative z-10 w-[340px] sm:w-[540px] md:w-[720px] lg:w-[860px] mx-auto py-4 px-3 text-xs font-bold text-black flex items-center justify-start select-none">
        <p>{t.footer.copyright}</p>
      </div>

      </div>
    </main>
  );
}
