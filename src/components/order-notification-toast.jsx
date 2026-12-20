"use client";

import React from "react";
import { BellRing, CheckCircle2, ChefHat, Clock, X, XCircle } from "lucide-react";
import styles from "./order-notification-toast.module.css";

function getToastMeta(toast) {
  const titleLower = String(toast?.title || "").toLowerCase();
  if (titleLower.includes("batal") || titleLower.includes("cancel")) {
    return {
      Icon: XCircle,
      iconClass: "bg-rose-50 text-rose-600",
      barClass: "bg-rose-500",
      durationMs: 8000,
    };
  }

  switch (toast?.type) {
    case "paid":
      return {
        Icon: CheckCircle2,
        iconClass: "bg-emerald-50 text-emerald-600",
        barClass: "bg-emerald-500",
        durationMs: 5000,
      };
    case "cooking":
      return {
        Icon: ChefHat,
        iconClass: "bg-sky-50 text-sky-600",
        barClass: "bg-sky-500",
        durationMs: 5000,
      };
    case "ready":
      return {
        Icon: BellRing,
        iconClass: "bg-amber-50 text-amber-600",
        barClass: "bg-[#FFD400]",
        durationMs: 8000,
      };
    default:
      if (titleLower.includes("selesai") || titleLower.includes("completed")) {
        return {
          Icon: CheckCircle2,
          iconClass: "bg-emerald-50 text-emerald-600",
          barClass: "bg-emerald-500",
          durationMs: 5000,
        };
      }
      return {
        Icon: Clock,
        iconClass: "bg-gray-100 text-gray-600",
        barClass: "bg-gray-400",
        durationMs: 5000,
      };
  }
}

export default function OrderNotificationToast({ toast, onDismiss, onSelect }) {
  if (!toast) return null;

  const { Icon, iconClass, barClass, durationMs } = getToastMeta(toast);
  const effectiveDuration = toast.durationMs || durationMs;

  return (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      data-ordering="status-toast"
      className={`fixed top-4 left-1/2 z-[60] w-[calc(100%-24px)] max-w-[390px] overflow-hidden rounded-2xl border border-gray-200/80 bg-white/95 shadow-[0_12px_32px_rgba(15,23,42,0.14)] backdrop-blur-md ${styles.toast}`}
    >
      <div className="flex items-start gap-3 px-4 py-3.5">
        <button
          type="button"
          onClick={() => {
            if (onSelect) onSelect(toast);
            if (onDismiss) onDismiss();
          }}
          className="flex flex-1 min-w-0 items-start gap-3 text-left cursor-pointer"
        >
          <span
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
          >
            <Icon className="w-5 h-5" strokeWidth={2} />
          </span>

          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-bold text-gray-950 leading-snug">
              {toast.title}
            </span>
            {toast.message && (
              <span className="mt-0.5 block text-[11.5px] font-medium text-gray-600 leading-relaxed line-clamp-2">
                {toast.message}
              </span>
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi"
          className="-mr-1 -mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Shrinking duration bar */}
      <div className="h-[3px] w-full bg-gray-100 overflow-hidden" aria-hidden="true">
        <div
          className={`h-full w-full ${barClass} ${styles.progress}`}
          style={{ animationDuration: `${effectiveDuration}ms` }}
        />
      </div>
    </div>
  );
}
