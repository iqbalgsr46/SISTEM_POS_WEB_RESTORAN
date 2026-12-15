"use client";

import React from "react";
import { ArrowLeft } from "lucide-react";

/**
 * Shared sticky navbar for ordering subpages (Cart, Checkout, Payment, Tracking).
 * Spans full viewport width while aligning inner controls with the content container.
 */
export default function OrderingSubpageHeader({
  title,
  onBack,
  backLabel = "Kembali ke Menu",
  mobileAlign = "center",
  badge = null,
}) {
  const isMobileLeft = mobileAlign === "left";

  return (
    <header
      data-ordering="subpage-header"
      className="w-full bg-white border-b border-gray-200/80 sticky top-0 z-30 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <div
        data-ordering="subpage-header-inner"
        className={`w-full px-4 py-3 flex items-center ${
          isMobileLeft ? "justify-start gap-3" : "justify-between lg:justify-start lg:gap-3"
        }`}
      >
        <button
          type="button"
          onClick={onBack}
          className="p-1.5 -ml-1.5 text-gray-800 hover:text-black transition-colors rounded-full hover:bg-gray-100 cursor-pointer shrink-0"
          aria-label={backLabel}
        >
          <ArrowLeft className="w-5 h-5 stroke-[2]" />
        </button>

        <h1 className="font-semibold text-[15px] text-gray-900 tracking-tight truncate">
          {title}
        </h1>

        {badge ? (
          <span className="hidden lg:inline-flex items-center ml-auto rounded-full bg-gray-100 px-3 py-1 text-[11px] font-medium text-gray-600 shrink-0">
            {badge}
          </span>
        ) : null}

        {!isMobileLeft && <div className="w-5 shrink-0 lg:hidden" aria-hidden="true" />}
      </div>
    </header>
  );
}
