"use client";

import React, { useState } from "react";
import { Download, LogOut, Printer, X } from "lucide-react";
import { downloadShiftReportPdf } from "@/lib/shift-report-pdf";

const FIXED_OPENING_CASH = 500000;

export default function PosShiftModal({
  open,
  activeShift,
  todayStats,
  cashierName,
  isSubmitting = false,
  error = "",
  printMode = "receipt",
  onPrintShift,
  onCloseShift,
  onClose,
}) {
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const [pdfError, setPdfError] = useState("");

  if (!open) return null;

  const isShiftActive = Boolean(activeShift);
  const cashTotal = Number(todayStats?.cashSales || 0);
  const qrisTotal = Number(todayStats?.qrisSales || 0);
  const totalRevenue = cashTotal + qrisTotal;
  const effectiveCashier = activeShift?.cashierName || cashierName || "Kasir";
  const dateLabel = todayStats?.dateLabel || "Hari Ini";

  const handleSavePdf = async () => {
    if (isSavingPdf) return;
    setPdfError("");
    setIsSavingPdf(true);
    try {
      await downloadShiftReportPdf({
        dateLabel,
        statusLabel: isShiftActive ? "Shift Aktif" : "Shift Ditutup",
        cashierName: effectiveCashier,
        cashSales: cashTotal,
        qrisSales: qrisTotal,
        cashCount: Number(todayStats?.cashCount || 0),
        qrisCount: Number(todayStats?.qrisCount || 0),
        orders: Array.isArray(todayStats?.orders) ? todayStats.orders : [],
      });
    } catch {
      setPdfError("Gagal membuat file PDF laporan. Coba ulangi.");
    } finally {
      setIsSavingPdf(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className={`fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto ${
        printMode === "shift"
          ? "print:static print:bg-white print:p-0 print:block"
          : "print:hidden"
      }`}
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="bg-[#21212F] text-[#F8F9FC] rounded-2xl w-full max-w-[420px] p-6 border border-[#30313D] space-y-4 my-auto print:bg-white print:text-gray-900 print:border-gray-300 print:max-w-none print:rounded-none print:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#30313D] print:border-b-2 print:border-gray-900">
          <div>
            <p className="hidden print:block text-[10px] font-bold tracking-widest uppercase text-gray-500">
              MIE ELON MUSK · OUTLET THAMRIN CIKARANG
            </p>
            <h3 className="text-sm font-bold text-[#F8F9FC] print:text-lg print:text-gray-900">
              Laporan &amp; Status Shift
            </h3>
            <p className="text-[11px] text-[#A1A1B0] print:text-gray-600 tabular-nums mt-0.5">
              {dateLabel} · Asia/Jakarta
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup dialog shift"
            className="text-[#A1A1B0] hover:text-[#F8F9FC] cursor-pointer disabled:opacity-50 print:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {(error || pdfError) && (
          <p
            role="alert"
            className="text-xs font-medium text-rose-300 bg-[#F43F5E]/10 border border-[#F43F5E]/30 rounded-xl px-3 py-2 print:hidden"
          >
            {error || pdfError}
          </p>
        )}

        <div className="space-y-2 text-xs">
          <div className="flex justify-between py-1.5 border-b border-[#30313D] print:border-gray-200">
            <span className="text-[#A1A1B0] print:text-gray-600">Status Shift</span>
            <span
              className={`font-semibold inline-flex items-center gap-1.5 print:text-gray-900 ${
                isShiftActive ? "text-[#10B981]" : "text-[#A1A1B0]"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full print:hidden ${
                  isShiftActive ? "bg-[#10B981]" : "bg-[#6B7280]"
                }`}
              />
              {isShiftActive ? "Shift Aktif" : "Shift Ditutup"}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#30313D] print:border-gray-200">
            <span className="text-[#A1A1B0] print:text-gray-600">Kasir Bertugas</span>
            <span className="font-semibold text-[#F8F9FC] print:text-gray-900">
              {effectiveCashier}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#30313D] print:border-gray-200">
            <span className="text-[#A1A1B0] print:text-gray-600">Modal Kas Awal</span>
            <span className="font-semibold text-[#F8F9FC] print:text-gray-900 tabular-nums">
              Rp{FIXED_OPENING_CASH.toLocaleString("id-ID")}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#30313D] print:border-gray-200">
            <span className="text-[#A1A1B0] print:text-gray-600">Tunai Lunas Hari Ini</span>
            <span className="font-bold text-[#10B981] print:text-gray-900 tabular-nums">
              Rp{cashTotal.toLocaleString("id-ID")}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#30313D] print:border-gray-200">
            <span className="text-[#A1A1B0] print:text-gray-600">QRIS Lunas Hari Ini</span>
            <span className="font-bold text-[#FFD600] print:text-gray-900 tabular-nums">
              Rp{qrisTotal.toLocaleString("id-ID")}
            </span>
          </div>
          <div className="flex justify-between items-baseline pt-2 print:border-t print:border-gray-900">
            <span className="font-semibold text-[#F8F9FC] print:text-gray-900">
              Total Pendapatan Hari Ini
            </span>
            <span className="text-base font-bold text-[#FFD600] print:text-gray-900 tabular-nums">
              Rp{totalRevenue.toLocaleString("id-ID")}
            </span>
          </div>
        </div>

        <p className="hidden print:block text-[10px] italic text-gray-500 pt-1">
          Catatan: Modal Kas Awal Rp{FIXED_OPENING_CASH.toLocaleString("id-ID")} tidak termasuk dalam Total Pendapatan Hari Ini.
        </p>

        <div className="space-y-2 pt-2 print:hidden">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isSubmitting || isSavingPdf}
              onClick={handleSavePdf}
              className="py-2.5 rounded-xl bg-[#17181F] hover:bg-[#292A35] border border-[#30313D] text-[#F8F9FC] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#FFD600]" />
              <span>{isSavingPdf ? "Menyimpan..." : "Simpan PDF"}</span>
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onPrintShift}
              className="py-2.5 rounded-xl bg-[#17181F] hover:bg-[#292A35] border border-[#30313D] text-[#F8F9FC] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5 text-[#FFD600]" />
              <span>Cetak Laporan</span>
            </button>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() =>
              onCloseShift({
                actualCash: FIXED_OPENING_CASH + cashTotal,
                handoverNotes: "",
              })
            }
            className="w-full py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isSubmitting ? "Menutup..." : "Tutup Shift"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
