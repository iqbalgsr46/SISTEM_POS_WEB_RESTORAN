"use client";

import React, { useEffect, useRef, useState } from "react";
import { Banknote, MapPin, Phone, QrCode, Store, User } from "lucide-react";
import OrderingSubpageHeader from "./ordering-subpage-header";
import OrderingQrisSimulationModal from "./ordering-qris-simulation-modal";
import { useOrderingLanguage } from "@/lib/ordering-language";
import { IS_QRIS_SIMULATION_ENABLED } from "@/lib/qris-simulation";

/**
 * Shared Step 3 (Data Pelanggan & Pembayaran) view for Takeaway and Dine-In flows.
 * Right column / mobile flow order: Ringkasan Tagihan -> Metode Pembayaran -> CTA.
 * In dev/UAT mode, selecting QRIS opens a mock QRIS simulation modal before order creation.
 */
export default function OrderingPaymentView({
  orderMode,
  tableNumber,
  customerName,
  onChangeCustomerName,
  customerPhone,
  onChangeCustomerPhone,
  paymentMethod,
  onChangePaymentMethod,
  totalCartItems,
  subtotal,
  pb1Tax = 0,
  totalPayment,
  isSubmittingOrder,
  paymentError,
  onClearPaymentError,
  onBack,
  onSubmitOrder,
}) {
  const { lang, copy } = useOrderingLanguage();
  const p = copy.payment;
  const m = copy.mode;
  const nameInputRef = useRef(null);
  const [qrisModalOpen, setQrisModalOpen] = useState(false);
  const [qrisModalSession, setQrisModalSession] = useState(0);

  const isDineIn = orderMode === "dine_in";
  const serviceBadge = isDineIn
    ? `${m.dineIn} · ${m.table} ${String(tableNumber || "").padStart(2, "0")}`
    : `${m.takeaway} · ${m.pickupCounter}`;

  const itemWord = totalCartItems === 1 ? copy.catalog.itemSingular : copy.catalog.itemPlural;
  const nameHasError = Boolean(paymentError) && !customerName.trim();
  const hasNonFieldError = Boolean(paymentError) && !nameHasError;

  useEffect(() => {
    if (nameHasError && nameInputRef.current) {
      nameInputRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      nameInputRef.current.focus({ preventScroll: true });
    }
  }, [nameHasError, paymentError]);

  const ctaLabel = isSubmittingOrder
    ? p.processing
    : paymentMethod === "cash"
      ? p.placeOrderCash
      : p.payNow;

  const isCtaDisabled = totalCartItems === 0 || isSubmittingOrder;

  const handlePrimaryAction = () => {
    if (isCtaDisabled) return;
    if (!customerName.trim()) {
      onSubmitOrder();
      return;
    }
    if (paymentMethod === "qris" && IS_QRIS_SIMULATION_ENABLED) {
      onClearPaymentError?.();
      setQrisModalSession((s) => s + 1);
      setQrisModalOpen(true);
      return;
    }
    onSubmitOrder();
  };

  return (
    <div
      data-ordering="payment"
      className="flex-1 flex flex-col bg-[#F5F5F5] pb-32 lg:pb-12 animate-in fade-in duration-150"
    >
      {/* Header Pembayaran */}
      <OrderingSubpageHeader
        title={p.title}
        backLabel={p.backToReview}
        onBack={onBack}
      />

      <div data-ordering="payment-body" className="flex flex-col">
        {/* Kolom Kiri: Kartu Outlet + Kartu Form Informasi Pelanggan (terpisah) */}
        <div data-ordering="payment-main" className="flex flex-col">
          {/* Kartu Outlet & Mode Layanan */}
          <div className="mx-4 mt-3.5 bg-white rounded-2xl border border-gray-200/75 shadow-2xs px-4 py-3.5 flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gray-50 text-gray-700 border border-gray-200/80">
              <Store className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <span className="text-[11px] text-gray-500 font-medium block truncate">
                Mie Elon Musk · Outlet Thamrin Cikarang
              </span>
              <span className="text-xs font-semibold text-gray-950 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                <span className="truncate">{serviceBadge}</span>
              </span>
            </div>
          </div>

          {/* Kartu Form Informasi Pelanggan */}
          <div className="mx-4 mt-3 bg-white rounded-2xl border border-gray-200/75 shadow-2xs p-4 lg:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-xs text-gray-900 uppercase tracking-tight">
                {p.customerInfo}
              </h2>
              <span className="text-[10.5px] font-medium text-rose-600">{p.requiredHint}</span>
            </div>

            {/* Nama Lengkap (Wajib) */}
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-gray-700 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-gray-400" />
                <span>
                  {p.fullNameLabel} <span className="text-rose-600">*</span>
                </span>
              </span>
              <input
                ref={nameInputRef}
                type="text"
                value={customerName}
                onChange={(e) => onChangeCustomerName(e.target.value)}
                placeholder={p.fullNamePlaceholder}
                maxLength={120}
                required
                aria-invalid={nameHasError}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-xs font-medium text-gray-900 placeholder:text-gray-400 focus:bg-white focus:outline-none transition-colors ${
                  nameHasError
                    ? "border-rose-500 bg-rose-50/40 ring-2 ring-rose-200 focus:border-rose-600"
                    : "border-gray-200 bg-gray-50/70 focus:border-gray-950"
                }`}
              />
              {nameHasError && (
                <span role="alert" className="block text-[11px] font-medium text-rose-600 pt-0.5">
                  {p.nameRequiredError}
                </span>
              )}
            </label>

            {/* Nomor WhatsApp / HP (Opsional, maksimal 12 digit, tanpa placeholder) */}
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-gray-700 flex items-start gap-1.5 leading-snug">
                <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
                <span>{p.phoneLabel}</span>
              </span>
              <input
                type="tel"
                inputMode="numeric"
                value={customerPhone}
                onChange={(e) =>
                  onChangeCustomerPhone(e.target.value.replace(/\D/g, "").slice(0, 12))
                }
                placeholder={p.phonePlaceholder}
                maxLength={12}
                className="w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3.5 py-2.5 text-xs font-medium text-gray-900 placeholder:text-gray-400 focus:border-gray-950 focus:bg-white focus:outline-none transition-colors"
              />
            </label>
          </div>
        </div>

        {/* Kolom Kanan: Ringkasan Tagihan dulu -> Pilih Metode Pembayaran + CTA */}
        <div
          data-ordering="payment-summary"
          className="flex flex-col lg:sticky lg:top-[76px]"
        >
          {/* 1. Ringkasan Tagihan */}
          <div
            data-ordering="checkout-totals"
            className="mx-4 mt-3 bg-white rounded-2xl border border-gray-200/75 p-4 lg:p-5 shadow-2xs"
          >
            <h3 className="font-semibold text-xs text-gray-900 uppercase tracking-tight mb-3">
              {p.billSummary}
            </h3>
            <div className="flex flex-col gap-2 text-xs">
              <div className="flex justify-between text-gray-600">
                <span>
                  {p.subtotal} ({totalCartItems} {itemWord})
                </span>
                <span className="font-semibold text-gray-900 tabular-nums">
                  Rp{subtotal.toLocaleString("id-ID")}
                </span>
              </div>
              {pb1Tax > 0 && (
                <div className="flex justify-between text-gray-600">
                  <span>{p.tax}</span>
                  <span className="font-semibold text-gray-900 tabular-nums">
                    Rp{pb1Tax.toLocaleString("id-ID")}
                  </span>
                </div>
              )}
              <div className="border-t border-dashed border-gray-200 pt-2.5 mt-0.5 flex justify-between items-baseline">
                <span className="font-semibold text-sm text-gray-950">{p.totalPayment}</span>
                <span className="text-base font-bold text-gray-950 tabular-nums">
                  Rp{totalPayment.toLocaleString("id-ID")}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Metode Pembayaran (+ CTA embedded di Desktop) */}
          <div
            data-ordering="checkout-payment"
            className="mx-4 mt-3 bg-white rounded-2xl border border-gray-200/75 p-4 lg:p-5 shadow-2xs"
          >
            <h3 className="font-semibold text-xs text-gray-900 uppercase tracking-tight mb-3">
              {p.methodTitle}
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onChangePaymentMethod("qris")}
                className={`py-3 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  paymentMethod === "qris"
                    ? "border-2 border-gray-950 bg-white text-gray-950 shadow-2xs"
                    : "border border-gray-200 text-gray-500 bg-gray-50/60 hover:bg-gray-100 font-medium"
                }`}
              >
                <QrCode className="w-4 h-4 stroke-[2.2]" />
                <span>{p.qrisTitle}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangePaymentMethod("cash")}
                className={`py-3 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  paymentMethod === "cash"
                    ? "border-2 border-gray-950 bg-white text-gray-950 shadow-2xs"
                    : "border border-gray-200 text-gray-500 bg-gray-50/60 hover:bg-gray-100 font-medium"
                }`}
              >
                <Banknote className="w-4 h-4 stroke-[2]" />
                <span>{p.cashTitle}</span>
              </button>
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-gray-500">
              {paymentMethod === "qris" ? p.qrisDesc : p.cashDesc}
            </p>

            {/* CTA & Non-field error embedded langsung di Desktop (>=1024px) */}
            <div className="hidden lg:block mt-4 pt-4 border-t border-gray-100 space-y-2.5">
              {hasNonFieldError && (
                <p
                  role="alert"
                  data-lang={lang}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                >
                  {paymentError}
                </p>
              )}
              <button
                type="button"
                onClick={handlePrimaryAction}
                disabled={isCtaDisabled}
                className={`w-full py-3.5 px-5 rounded-xl text-sm transition-all active:scale-[0.99] cursor-pointer flex items-center justify-center ${
                  isCtaDisabled
                    ? "bg-gray-200 text-gray-400 cursor-not-allowed font-medium shadow-none"
                    : "bg-[#FFD400] hover:bg-[#E6BF00] text-gray-950 font-semibold shadow-xs"
                }`}
              >
                {ctaLabel}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bar Pembayaran (Khusus Mobile/Tablet < 1024px) */}
      <div className="fixed bottom-0 max-w-[430px] w-full z-40 lg:hidden pointer-events-none">
        {hasNonFieldError && (
          <div className="px-3 mb-2 pointer-events-auto">
            <p
              role="alert"
              data-lang={lang}
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 shadow-sm"
            >
              {paymentError}
            </p>
          </div>
        )}

        <div
          data-ordering="bottom-actions"
          className="w-full bg-white border-t border-gray-100 rounded-t-2xl shadow-[0_-4px_16px_rgba(0,0,0,0.06)] px-5 py-3.5 pointer-events-auto"
        >
          <div data-ordering="bottom-actions-inner" className="w-full flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] text-gray-400 font-medium block leading-tight">
                {p.totalPayment}
              </span>
              <span className="text-[17px] font-semibold text-gray-950 block mt-0.5 tabular-nums">
                Rp{totalPayment.toLocaleString("id-ID")}
              </span>
            </div>

            <button
              type="button"
              onClick={handlePrimaryAction}
              disabled={isCtaDisabled}
              className={`px-5 py-3 rounded-xl text-xs transition-all active:scale-95 cursor-pointer flex items-center justify-center min-w-[155px] ${
                isCtaDisabled
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed font-medium shadow-none"
                  : "bg-[#FFD400] hover:bg-[#E6BF00] text-gray-950 font-semibold shadow-xs"
              }`}
            >
              {ctaLabel}
            </button>
          </div>
        </div>
      </div>

      {/* Modal Simulasi QRIS Khusus UAT */}
      <OrderingQrisSimulationModal
        key={qrisModalSession}
        open={qrisModalOpen}
        amount={totalPayment}
        serviceBadge={serviceBadge}
        isSubmitting={isSubmittingOrder}
        error={paymentError}
        copy={p}
        onConfirmPaid={onSubmitOrder}
        onClose={() => {
          if (!isSubmittingOrder) setQrisModalOpen(false);
        }}
      />
    </div>
  );
}
