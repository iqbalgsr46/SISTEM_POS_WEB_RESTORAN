"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer } from "lucide-react";
import { getOrderPaymentLabel } from "./order-tracking-state.mjs";
import { downloadReceiptPdf } from "@/lib/receipt-pdf";

function formatRp(amount) {
  return `Rp${Math.round(Number(amount || 0)).toLocaleString("id-ID")}`;
}

function formatReceiptDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
      .format(d)
      .replace(",", "") + " WIB"
  );
}

function stripQtyPrefix(name, qty) {
  const raw = String(name || "").trim();
  const prefix = `${qty}x `;
  if (raw.toLowerCase().startsWith(prefix.toLowerCase())) {
    return raw.slice(prefix.length).trim();
  }
  return raw;
}

export default function DigitalReceipt({
  order,
  showPrintButton = true,
  className = "",
  receiptContainerClassName = "",
  actionsContainerClassName = "",
  actionButtonClassName = "",
}) {
  const [qrUrl, setQrUrl] = useState("");
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const [saveError, setSaveError] = useState("");

  const orderRef = order?.orderNumber || order?.ticketNumber || order?.id || "";

  const explicitTakeaway =
    order?.orderMode === "takeaway" ||
    String(order?.orderType || "").toLowerCase().includes("take") ||
    String(order?.source || "").toLowerCase().includes("take");

  const isDineIn =
    !explicitTakeaway &&
    (order?.orderMode === "dine_in" ||
      String(order?.orderType || "").toLowerCase().includes("dine") ||
      String(order?.source || "").toLowerCase().includes("dine") ||
      Boolean(order?.tableNumber));

  useEffect(() => {
    if (!orderRef) {
      setQrUrl("");
      return;
    }
    const origin =
      typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const modePath = isDineIn ? "/dine-in" : "/takeaway";
    const payload = `${origin}${modePath}?view=tracking&orderId=${encodeURIComponent(orderRef)}`;

    QRCode.toDataURL(payload, {
      width: 180,
      margin: 1,
      color: { dark: "#111827", light: "#FFFFFF" },
    })
      .then((url) => setQrUrl(url))
      .catch(() => setQrUrl(""));
  }, [orderRef, isDineIn]);

  const items = useMemo(
    () => (Array.isArray(order?.items) ? order.items : []),
    [order?.items]
  );

  const totalQty = useMemo(
    () => items.reduce((sum, it) => sum + Math.max(1, Number(it.qty || it.quantity || 1)), 0),
    [items]
  );

  const subtotal = useMemo(() => {
    if (order?.subtotal !== undefined && order?.subtotal !== null) {
      return Number(order.subtotal);
    }
    return items.reduce((sum, it) => {
      const q = Math.max(1, Number(it.qty || it.quantity || 1));
      return sum + Number(it.price || 0) * q;
    }, 0);
  }, [order?.subtotal, items]);

  const serviceFee = Number(order?.serviceFee ?? order?.service_fee ?? 0);
  const taxAmount = Number(order?.taxAmount ?? order?.pb1Tax ?? order?.tax_amount ?? 0);
  const grandTotal =
    order?.totalAmount !== undefined && order?.totalAmount !== null
      ? Number(order.totalAmount)
      : order?.grandTotal !== undefined && order?.grandTotal !== null
      ? Number(order.grandTotal)
      : subtotal + serviceFee + taxAmount;

  const isCashPayment =
    String(order?.paymentMethod || "").toUpperCase() === "CASH" ||
    String(order?.paymentMethod || "").toUpperCase() === "TUNAI";
  const cashTendered =
    isCashPayment && Number(order?.cashTendered || 0) > 0
      ? Math.round(Number(order.cashTendered))
      : 0;
  const changeDue =
    cashTendered > 0
      ? Math.max(0, Number(order?.changeDue ?? cashTendered - grandTotal))
      : 0;

  const rawCustomerName = String(order?.customerName || "").trim();
  const displayCustomerName =
    isDineIn && /^meja\s+\d+$/i.test(rawCustomerName)
      ? "Tamu"
      : rawCustomerName || "Pelanggan";

  const purposeLabel = isDineIn
    ? order?.tableNumber
      ? `DINE IN · MEJA ${String(order.tableNumber).padStart(2, "0")}`
      : "DINE IN"
    : "TAKEAWAY · PICKUP COUNTER";

  const handleSavePdf = async () => {
    if (isSavingPdf) return;
    setSaveError("");
    setIsSavingPdf(true);
    try {
      const paymentLabel = order.paymentMethod
        ? `${
            String(order.paymentMethod).toUpperCase() === "CASH"
              ? "TUNAI"
              : String(order.paymentMethod).toUpperCase()
          } · ${getOrderPaymentLabel(order)}`
        : "";
      await downloadReceiptPdf({
        dateLabel: formatReceiptDate(order.createdAt),
        ticketNumber: order.ticketNumber,
        customerName: displayCustomerName,
        purposeLabel,
        cashierName: order.cashierName,
        paymentLabel,
        items,
        totalQty,
        subtotal,
        serviceFee,
        taxAmount,
        grandTotal,
        cashTendered,
        changeDue,
        qrDataUrl: qrUrl,
      });
    } catch {
      setSaveError("Gagal membuat file PDF struk. Coba ulangi.");
    } finally {
      setIsSavingPdf(false);
    }
  };

  if (!order) return null;

  return (
    <div className={className}>
      <div className={receiptContainerClassName || undefined}>
        <div
          id="printable-receipt"
          className="mx-auto rounded-xl border border-gray-200 bg-[#FFFEFC] px-4 py-4 text-gray-800 shadow-xs font-mono text-[11px] leading-relaxed"
        >
        {/* Header Brand & Outlet */}
        <div className="text-center pb-3 border-b border-dashed border-gray-300">
          <div className="flex flex-col items-center justify-center gap-1">
            <img
              src="/images/logo-mie-elon-musk-bw.jpg"
              alt="Logo Mie Elon Musk"
              className="h-14 w-14 object-contain"
            />
            <span className="font-sans text-sm font-black tracking-tight text-gray-900">
              MIE ELON MUSK
            </span>
          </div>
          <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-700">
            OUTLET THAMRIN CIKARANG
          </p>
          <p className="text-[10px] text-gray-500">
            Jl. MH. Thamrin, Lippo Cikarang · IG: @mieelonmusk.id
          </p>
        </div>

        {/* Metadata Transaksi */}
        <dl className="py-2.5 border-b border-dashed border-gray-300 space-y-1 text-[10.5px]">
          <div className="flex justify-between gap-2">
            <dt className="text-gray-500">Date</dt>
            <dd className="text-right font-medium text-gray-800">
              {formatReceiptDate(order.createdAt)}
            </dd>
          </div>
          {order.ticketNumber && (
            <div className="flex justify-between gap-2">
              <dt className="text-gray-500">Tiket</dt>
              <dd className="text-right font-semibold text-gray-900">#{order.ticketNumber}</dd>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <dt className="text-gray-500">Nama</dt>
            <dd className="text-right font-medium text-gray-800">
              {displayCustomerName}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-gray-500">Purpose</dt>
            <dd className="text-right font-semibold text-gray-900">{purposeLabel}</dd>
          </div>
          {order.cashierName && (
            <div className="flex justify-between gap-2">
              <dt className="text-gray-500">Cashier</dt>
              <dd className="text-right font-medium text-gray-800">{order.cashierName}</dd>
            </div>
          )}
          {order.paymentMethod && (
            <div className="flex justify-between gap-2">
              <dt className="text-gray-500">Pembayaran</dt>
              <dd className="text-right font-semibold text-gray-900">
                {String(order.paymentMethod).toUpperCase() === "CASH"
                  ? "TUNAI"
                  : String(order.paymentMethod).toUpperCase()}{" "}
                · {getOrderPaymentLabel(order)}
              </dd>
            </div>
          )}
        </dl>

        {/* Daftar Item Pesanan */}
        {items.length > 0 && (
          <div className="py-2.5 border-b border-dashed border-gray-300 space-y-1.5">
            {items.map((it, idx) => {
              const qty = Math.max(1, Number(it.qty || it.quantity || 1));
              const unitPrice = Number(it.price || 0);
              const lineTotal = unitPrice * qty;
              const cleanName = stripQtyPrefix(it.name, qty);
              const noteText = it.notes || it.note;
              return (
                <div key={it.id ?? idx} className="space-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="w-4 shrink-0 font-semibold text-gray-900 tabular-nums">
                        {qty}
                      </span>
                      <span className="uppercase font-medium text-gray-800 break-words">
                        {cleanName}
                      </span>
                    </div>
                    <span className="shrink-0 font-semibold text-gray-900 tabular-nums">
                      {lineTotal > 0 ? formatRp(lineTotal) : "-"}
                    </span>
                  </div>
                  {noteText && (
                    <p className="pl-6 text-[9.5px] italic text-gray-500">Catatan: {noteText}</p>
                  )}
                </div>
              );
            })}
            <p className="pt-1 text-[10px] font-semibold text-gray-600">
              {totalQty} {totalQty === 1 ? "item" : "items"}
            </p>
          </div>
        )}

        {/* Rincian Biaya & Grand Total */}
        <div className="py-2.5 border-b border-dashed border-gray-300 space-y-1">
          <div className="flex justify-between text-gray-600">
            <span>Subtotal</span>
            <span className="tabular-nums font-medium text-gray-800">{formatRp(subtotal)}</span>
          </div>
          {serviceFee > 0 && (
            <div className="flex justify-between text-gray-600">
              <span>Biaya Layanan</span>
              <span className="tabular-nums font-medium text-gray-800">{formatRp(serviceFee)}</span>
            </div>
          )}
          {taxAmount > 0 && (
            <div className="flex justify-between text-gray-600">
              <span>Pajak Resto (10%)</span>
              <span className="tabular-nums font-medium text-gray-800">{formatRp(taxAmount)}</span>
            </div>
          )}

          <div className="my-1.5 border-t border-dashed border-gray-300 pt-2 flex items-baseline justify-between">
            <span className="font-sans text-xs font-extrabold text-gray-900">Grand Total</span>
            <span className="font-sans text-base font-black text-gray-950 tabular-nums">
              {formatRp(grandTotal)}
            </span>
          </div>
          {cashTendered > 0 && (
            <div className="pt-1 space-y-0.5 text-[10.5px]">
              <div className="flex justify-between text-gray-600">
                <span>Tunai</span>
                <span className="tabular-nums font-medium text-gray-800">{formatRp(cashTendered)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Kembalian</span>
                <span className="tabular-nums font-semibold text-gray-900">{formatRp(changeDue)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer & QR Code Tracking */}
        <div className="pt-3 text-center space-y-2">
          <div className="text-[10px] text-gray-600 leading-snug">
            <p>Terima Kasih atas Kunjungan Anda.</p>
            <p>Selamat Menikmati!</p>
          </div>

          {qrUrl && (
            <div className="pt-1 flex flex-col items-center gap-1">
              <p className="text-[9.5px] text-gray-500">
                Scan QR-Code untuk Pantau Status Pesanan:
              </p>
              <div className="rounded-lg border border-gray-200 bg-white p-1.5">
                <img
                  src={qrUrl}
                  alt={`QR Tracking ${orderRef}`}
                  className="h-20 w-20 object-contain"
                />
              </div>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Tombol Simpan PDF & Cetak (Hanya muncul di layar) */}
      {showPrintButton && (
        <div className={`mt-3 flex flex-col gap-1.5 print:hidden ${actionsContainerClassName || "items-end"}`}>
          <div className={`flex items-center gap-2 ${actionsContainerClassName ? "w-full" : "justify-end"}`}>
            <button
              type="button"
              disabled={isSavingPdf}
              onClick={handleSavePdf}
              className={
                actionButtonClassName
                  ? `inline-flex flex-1 items-center justify-center gap-1.5 ${actionButtonClassName}`
                  : "inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 shadow-xs transition-colors hover:bg-gray-100 cursor-pointer disabled:opacity-60"
              }
            >
              <Download size={13} aria-hidden="true" />
              <span>{isSavingPdf ? "Menyimpan..." : "Simpan PDF"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") window.print();
              }}
              className={
                actionButtonClassName
                  ? `inline-flex flex-1 items-center justify-center gap-1.5 ${actionButtonClassName}`
                  : "inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 shadow-xs transition-colors hover:bg-gray-100 cursor-pointer"
              }
            >
              <Printer size={13} aria-hidden="true" />
              <span>Cetak</span>
            </button>
          </div>
          {saveError && (
            <p role="alert" className="text-[11px] font-medium text-rose-500">
              {saveError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
