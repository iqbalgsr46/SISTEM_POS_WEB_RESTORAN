"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, ReceiptText } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { useCustomerAuth } from "@/components/providers/customer-auth-provider";
import { CustomerOrdersList } from "@/components/customer/customer-orders-list";

export default function CustomerOrdersPage() {
  const { customer, loading } = useCustomerAuth();

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#161616]">
      <SiteHeader />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Link
              href={customer ? "/profile" : "/"}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-black mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {customer ? "Kembali ke profil" : "Kembali ke beranda"}
            </Link>
            <h1 className="font-display text-2xl font-black uppercase text-neutral-900">Riwayat Pesanan</h1>
            <p className="text-xs text-neutral-500 mt-0.5">Daftar pesanan yang pernah kamu buat menggunakan akun ini.</p>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-neutral-500 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#F5A623]" />
            <p className="text-xs font-medium">Memuat riwayat pesanan...</p>
          </div>
        ) : !customer ? (
          <div className="rounded-3xl bg-white border border-black/10 p-8 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-[#F5A623]/20 flex items-center justify-center mx-auto">
              <ReceiptText className="w-6 h-6 text-[#161616]" />
            </div>
            <div>
              <h2 className="font-display text-lg font-black uppercase">Masuk untuk melihat riwayat</h2>
              <p className="text-xs text-neutral-500 mt-1">Riwayat pesanan hanya tersedia untuk akun pelanggan yang sudah masuk.</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link
                href="/login?next=/orders"
                className="rounded-full bg-[#161616] px-6 py-2.5 text-xs font-bold text-[#F5A623] hover:bg-neutral-800 transition"
              >
                Masuk dengan Google
              </Link>
              <Link
                href="/takeaway"
                className="rounded-full border border-neutral-300 bg-white px-5 py-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition"
              >
                Lanjutkan tanpa login
              </Link>
            </div>
          </div>
        ) : (
          <CustomerOrdersList />
        )}
      </main>
    </div>
  );
}
