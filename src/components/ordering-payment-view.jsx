"use client";

import React from "react";
import { Banknote, MapPin, Phone, QrCode, Store, User, FileText } from "lucide-react";
import OrderingSubpageHeader from "./ordering-subpage-header";

/**
 * Shared Step 3 (Data Pelanggan & Pembayaran) view for Takeaway and Dine-In flows.
 */
export default function OrderingPaymentView({
  orderMode,
  tableNumber,
  customerName,
  onChangeCustomerName,
  customerPhone,
  onChangeCustomerPhone,
  extraNotes,
  onChangeExtraNotes,
  paymentMethod,
  onChangePaymentMethod,
  totalCartItems,
  subtotal,
  pb1Tax = 0,
  totalPayment,
  isSubmittingOrder,
  paymentError,
  onBack,
  onSubmitOrder,
}) {
  const isDineIn = orderMode === "dine_in";
  const serviceBadge = isDineIn
    ? `Dine-In · Meja ${String(tableNumber || "").padStart(2, "0")}`
    : "Takeaway · Pickup Counter";

  return (
    <div
      data-ordering="payment"
      className="flex-1 flex flex-col bg-[#F5F5F5] pb-32 animate-in fade-in duration-150"
    >
      {/* Header Pembayaran */}
      <OrderingSubpageHeader
        title="Pembayaran"
        backLabel="Kembali ke Review Pesanan"
        badge={serviceBadge}
        onBack={onBack}
      />

      <div data-ordering="payment-body" className="flex flex-col">
        <div data-ordering="payment-main" className="flex flex-col">
          {/* Info Outlet & Tipe Layanan */}
          <div className="mx-4 mt-3.5 bg-white border border-gray-200/80 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200/70">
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
          </div>

          {/* Form Informasi Pelanggan */}
          <div className="mx-4 mt-3 bg-white rounded-2xl border border-gray-100 p-4 shadow-2xs space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-xs text-gray-900 uppercase tracking-tight">
            Informasi Pelanggan
          </h2>
          <span className="text-[10.5px] font-medium text-rose-600">* Wajib diisi</span>
        </div>

        {/* Nama Lengkap (Wajib) */}
        <label className="block space-y-1">
          <span className="text-xs font-medium text-gray-700 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-gray-400" />
            <span>
              Nama Lengkap <span className="text-rose-600">*</span>
            </span>
          </span>
          <input
            type="text"
            value={customerName}
            onChange={(e) => onChangeCustomerName(e.target.value)}
            placeholder="Masukkan nama lengkap Anda"
            maxLength={120}
            required
            className="w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 text-xs font-medium text-gray-900 placeholder:text-gray-400 focus:border-gray-950 focus:bg-white focus:outline-none transition-colors"
          />
        </label>

        {/* Nomor WhatsApp / HP (Opsional) */}
        <label className="block space-y-1">
          <span className="text-xs font-medium text-gray-700 flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-gray-400" />
            <span>No. WhatsApp / HP (Opsional)</span>
          </span>
          <input
            type="tel"
            value={customerPhone}
            onChange={(e) => onChangeCustomerPhone(e.target.value)}
            placeholder="Contoh: 081234567890"
            maxLength={30}
            className="w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 text-xs font-medium text-gray-900 placeholder:text-gray-400 focus:border-gray-950 focus:bg-white focus:outline-none transition-colors"
          />
        </label>

        {/* Catatan Tambahan (Opsional) */}
        <label className="block space-y-1">
          <span className="text-xs font-medium text-gray-700 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-gray-400" />
            <span>Catatan Pesanan (Opsional)</span>
          </span>
          <textarea
            rows={2}
            value={extraNotes}
            onChange={(e) => onChangeExtraNotes(e.target.value)}
            placeholder="Contoh: sambal dipisah, sendok/garpu 2 set..."
            maxLength={1000}
            className="w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2 text-xs font-medium text-gray-900 placeholder:text-gray-400 focus:border-gray-950 focus:bg-white focus:outline-none transition-colors resize-none"
          />
          </label>
        </div>
        </div>

        <div data-ordering="payment-summary" className="flex flex-col">
          {/* Metode Pembayaran */}
          <div
            data-ordering="checkout-payment"
            className="mx-4 mt-3 bg-white rounded-2xl border border-gray-100 p-4 shadow-2xs"
          >
        <h3 className="font-semibold text-xs text-gray-900 uppercase tracking-tight mb-2.5">
          Pilih Metode Pembayaran
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChangePaymentMethod("qris")}
            className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all ${
              paymentMethod === "qris"
                ? "border-2 border-gray-950 bg-white text-gray-950 shadow-2xs"
                : "border border-gray-200 text-gray-500 bg-gray-50/60 hover:bg-gray-100 font-medium"
            }`}
          >
            <QrCode className="w-4 h-4 stroke-[2.2]" />
            <span>QRIS Otomatis</span>
          </button>
          <button
            type="button"
            onClick={() => onChangePaymentMethod("cash")}
            className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all ${
              paymentMethod === "cash"
                ? "border-2 border-gray-950 bg-white text-gray-950 shadow-2xs"
                : "border border-gray-200 text-gray-500 bg-gray-50/60 hover:bg-gray-100 font-medium"
            }`}
          >
            <Banknote className="w-4 h-4 stroke-[2]" />
            <span>Tunai di Kasir</span>
          </button>
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-gray-500">
          {paymentMethod === "qris"
            ? "QRIS terverifikasi otomatis (Lunas) tanpa menunggu konfirmasi kasir, pesanan langsung diteruskan ke dapur."
            : "Pembayaran tunai diselesaikan langsung di kasir dan menunggu konfirmasi kasir."}
        </p>
      </div>

      {/* Rincian Tagihan */}
      <div
        data-ordering="checkout-totals"
        className="mx-4 mt-3 bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs"
      >
        <h3 className="font-semibold text-xs text-gray-900 uppercase tracking-tight mb-2.5">
          Rincian Pembayaran
        </h3>
        <div className="flex flex-col gap-2 text-xs">
          <div className="flex justify-between text-gray-600">
            <span>Subtotal ({totalCartItems} item)</span>
            <span className="font-semibold text-gray-900">
              Rp{subtotal.toLocaleString("id-ID")}
            </span>
          </div>
          {pb1Tax > 0 && (
            <div className="flex justify-between text-gray-600">
              <span>Pajak Resto (10%)</span>
              <span className="font-semibold text-gray-900">
                Rp{pb1Tax.toLocaleString("id-ID")}
              </span>
            </div>
          )}
          <div className="border-t border-dashed border-gray-200 pt-2 flex justify-between font-semibold text-sm text-gray-950">
            <span>Total Pembayaran</span>
            <span className="text-gray-950 font-bold">
              Rp{totalPayment.toLocaleString("id-ID")}
            </span>
          </div>
        </div>
      </div>
      </div>
      </div>

      {/* Bottom Bar Pembayaran */}
      <div
        data-ordering="bottom-actions"
        className="fixed bottom-0 max-w-[430px] w-full bg-white border-t border-gray-100 rounded-t-2xl shadow-[0_-4px_16px_rgba(0,0,0,0.06)] px-5 py-3.5 z-40"
      >
        <div data-ordering="bottom-actions-inner" className="w-full flex items-center justify-between">
          <div>
            <span className="text-[11px] text-gray-400 font-medium block leading-tight">
              Total Pembayaran
            </span>
            <span className="text-[17px] font-semibold text-gray-950 block mt-0.5">
              Rp{totalPayment.toLocaleString("id-ID")}
            </span>
          </div>

          <button
            type="button"
            onClick={onSubmitOrder}
            disabled={totalCartItems === 0 || isSubmittingOrder}
            className={`px-5 py-3 rounded-xl text-xs transition-all active:scale-95 cursor-pointer flex items-center justify-center min-w-[155px] ${
              totalCartItems === 0 || isSubmittingOrder
                ? "bg-gray-200 text-gray-400 cursor-not-allowed font-medium shadow-none"
                : "bg-[#FFD400] hover:bg-[#E6BF00] text-gray-950 font-semibold shadow-xs"
            }`}
          >
            {isSubmittingOrder ? "Memproses..." : "Bayar Sekarang"}
          </button>
        </div>

        {paymentError && (
          <p role="alert" className="absolute bottom-full inset-x-0 bg-red-50 border-t border-red-200 px-4 py-2.5 text-xs font-medium text-red-700">
            {paymentError}
          </p>
        )}
      </div>
    </div>
  );
}
