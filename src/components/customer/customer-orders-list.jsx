"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, ReceiptText, ShoppingBag, UtensilsCrossed } from "lucide-react";

const STATUS_META = {
  NEW: { label: "Baru", cls: "bg-blue-100 text-blue-800" },
  PENDING: { label: "Menunggu", cls: "bg-amber-100 text-amber-800" },
  COOKING: { label: "Diproses", cls: "bg-amber-100 text-amber-800" },
  READY: { label: "Siap", cls: "bg-emerald-100 text-emerald-800" },
  COMPLETED: { label: "Selesai", cls: "bg-neutral-200 text-neutral-800" },
  CANCELLED: { label: "Dibatalkan", cls: "bg-red-100 text-red-800" },
};

function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

function formatDateWib(iso) {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso)) + " WIB";
}

export function CustomerOrdersList() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/customer/orders", { cache: "no-store", credentials: "same-origin" });
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data?.message || "Gagal memuat riwayat pesanan.");
          return;
        }
        setOrders(Array.isArray(data.orders) ? data.orders : []);
      } catch {
        if (active) setError("Tidak dapat terhubung ke server.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-neutral-500 gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-[#F5A623]" />
        <p className="text-xs font-medium">Memuat riwayat pesanan...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
        {error}
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-8 text-center space-y-3">
        <ReceiptText className="w-8 h-8 mx-auto text-neutral-400" />
        <div>
          <p className="text-sm font-semibold text-neutral-800">Belum ada riwayat pesanan</p>
          <p className="text-xs text-neutral-500 mt-1">Pesanan takeaway atau dine-in saat kamu masuk akan tercatat di sini.</p>
        </div>
        <Link
          href="/takeaway"
          className="inline-flex items-center justify-center rounded-full bg-[#161616] px-5 py-2.5 text-xs font-semibold text-[#F5A623] hover:bg-neutral-800 transition"
        >
          Pesan Takeaway Sekarang
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {orders.map((order) => {
        const statusMeta = STATUS_META[order.status] || { label: order.status, cls: "bg-neutral-100 text-neutral-700" };
        const isTakeaway = order.source === "Takeaway";
        const isDineIn = order.source === "Dine-In";
        const sourceLabel = isTakeaway
          ? "Takeaway"
          : isDineIn
            ? `Dine-In${order.tableNumber ? ` · Meja ${order.tableNumber}` : ""}`
            : order.source || "Pesanan";
        const trackHref = isTakeaway
          ? `/takeaway?orderId=${encodeURIComponent(order.id)}&view=tracking`
          : isDineIn && order.tableNumber
            ? `/dine-in?meja=${encodeURIComponent(order.tableNumber)}&orderId=${encodeURIComponent(order.id)}&view=tracking`
            : `/takeaway?orderId=${encodeURIComponent(order.id)}&view=tracking`;

        return (
          <article key={order.id} className="rounded-2xl border border-black/10 bg-white p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F5A623]/20 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-900">
                    {isTakeaway ? <ShoppingBag className="w-3 h-3" /> : <UtensilsCrossed className="w-3 h-3" />}
                    {sourceLabel}
                  </span>
                  <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.cls}`}>
                    {statusMeta.label}
                  </span>
                </div>
                <p className="text-sm font-bold text-neutral-900">{order.ticketNumber || order.id}</p>
                <p className="text-[11px] text-neutral-500">{formatDateWib(order.createdAt)}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-black text-neutral-900">{formatRupiah(order.totalAmount)}</p>
                <p className="text-[11px] font-medium text-neutral-500">
                  {order.paymentMethod} · {order.paymentStatus === "PAID" ? "Lunas" : "Menunggu"}
                </p>
              </div>
            </div>

            <div className="border-t border-black/5 pt-2.5 space-y-1">
              {(order.items || []).map((item) => (
                <div key={item.id} className="flex items-baseline justify-between gap-3 text-xs text-neutral-700">
                  <span className="truncate">{item.name}</span>
                  <span className="shrink-0 font-medium text-neutral-900">
                    {formatRupiah(Number(item.price || 0) * Number(item.qty || 1))}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end pt-1">
              <Link
                href={trackHref}
                className="text-xs font-semibold text-[#161616] underline decoration-[#F5A623] decoration-2 underline-offset-2 hover:text-black"
              >
                Lihat detail pesanan
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
