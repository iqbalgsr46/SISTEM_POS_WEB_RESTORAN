"use client";

import React, { useMemo, useState } from "react";
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  CheckCircle2,
  ChefHat,
  ChevronRight,
  Clock,
  Trash2,
  XCircle,
} from "lucide-react";
import OrderingSubpageHeader from "./ordering-subpage-header";

const FILTERS = [
  { id: "all", label: "Semua" },
  { id: "kitchen", label: "Dapur & Saji" },
  { id: "order", label: "Pesanan & Bayar" },
];

function resolveNotificationMeta(item) {
  const titleLower = (item?.title || "").toLowerCase();

  if (titleLower.includes("batal") || titleLower.includes("cancel")) {
    return {
      Icon: XCircle,
      badgeClass: "bg-rose-50 text-rose-600",
      category: "order",
    };
  }

  switch (item?.type) {
    case "paid":
      return {
        Icon: CheckCircle2,
        badgeClass: "bg-emerald-50 text-emerald-600",
        category: "order",
      };
    case "cooking":
      return {
        Icon: ChefHat,
        badgeClass: "bg-sky-50 text-sky-600",
        category: "kitchen",
      };
    case "ready":
      return {
        Icon: BellRing,
        badgeClass: "bg-amber-50 text-amber-600",
        category: "kitchen",
      };
    default:
      if (titleLower.includes("selesai")) {
        return {
          Icon: CheckCircle2,
          badgeClass: "bg-emerald-50 text-emerald-600",
          category: "kitchen",
        };
      }
      return {
        Icon: Clock,
        badgeClass: "bg-slate-100 text-slate-600",
        category: "order",
      };
  }
}

/**
 * Full-screen dedicated Notification Center view for Dine-In, Takeaway, and /notifications.
 * Clean borderless cards, zero emoji, Lucide vector icons, and aligned desktop two-column layout.
 */
export default function OrderingNotificationsView({
  notifications = [],
  unreadCount = 0,
  permissionStatus = "default",
  channelBadge = null,
  onBack,
  onExploreMenu,
  onClearAll,
  onMarkAllAsRead,
  onEnablePush,
  onNotificationClick,
}) {
  const [activeFilter, setActiveFilter] = useState("all");

  const filterCounts = useMemo(() => {
    let kitchen = 0;
    let order = 0;
    for (const item of notifications) {
      const { category } = resolveNotificationMeta(item);
      if (category === "kitchen") kitchen += 1;
      else order += 1;
    }
    return {
      all: notifications.length,
      kitchen,
      order,
    };
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    if (activeFilter === "all") return notifications;
    return notifications.filter(
      (item) => resolveNotificationMeta(item).category === activeFilter
    );
  }, [notifications, activeFilter]);

  const isPushGranted = permissionStatus === "granted";
  const isPushBlocked = permissionStatus === "denied";
  const isPushUnsupported = permissionStatus === "unsupported";

  return (
    <div
      data-ordering="notifications"
      className="flex-1 flex flex-col bg-[#F5F5F5] min-h-screen pb-16 animate-in fade-in duration-150"
    >
      <OrderingSubpageHeader
        title="Notifikasi Pesanan"
        backLabel="Kembali ke Menu"
        mobileAlign="left"
        badge={channelBadge}
        onBack={onBack}
      />

      <div
        data-ordering="notifications-body"
        className="w-full px-4 pt-4 flex flex-col gap-3"
      >
        {/* Mobile Top Summary & Filter Chips */}
        <div className="flex flex-col gap-2.5 lg:hidden">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="text-xs font-medium text-gray-500">
              {unreadCount > 0
                ? `${unreadCount} belum dibaca · ${notifications.length} total`
                : notifications.length > 0
                ? `${notifications.length} riwayat notifikasi`
                : "Belum ada aktivitas terbaru"}
            </span>
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="px-2 py-1 rounded-lg text-xs font-medium text-gray-500 hover:text-rose-600 hover:bg-rose-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Hapus Semua
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {FILTERS.map((filter) => {
              const isActive = activeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setActiveFilter(filter.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? "bg-gray-900 text-white shadow-2xs"
                      : "bg-white text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {filter.label} ({filterCounts[filter.id]})
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Left Sidebar */}
        <aside
          data-ordering="notifications-sidebar"
          className="hidden lg:flex lg:flex-col lg:gap-4"
        >
          <div className="bg-white rounded-2xl p-5 shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" strokeWidth={1.85} />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-gray-900 leading-snug">
                  Pusat Notifikasi
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {unreadCount > 0
                    ? `${unreadCount} notifikasi belum dibaca`
                    : notifications.length > 0
                    ? `${notifications.length} riwayat tersimpan`
                    : "Belum ada aktivitas terbaru"}
                </p>
              </div>
            </div>

            <nav aria-label="Filter notifikasi" className="mt-4 space-y-1">
              {FILTERS.map((filter) => {
                const isActive = activeFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => setActiveFilter(filter.id)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#FFF3BF] text-gray-950 font-semibold"
                        : "text-gray-600 hover:bg-gray-50 font-medium"
                    }`}
                  >
                    <span>{filter.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] tabular-nums ${
                        isActive
                          ? "bg-white/90 text-gray-900 font-semibold"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {filterCounts[filter.id]}
                    </span>
                  </button>
                );
              })}
            </nav>

            {(unreadCount > 0 || notifications.length > 0) && (
              <div className="mt-4 pt-3 space-y-2">
                {unreadCount > 0 && onMarkAllAsRead && (
                  <button
                    type="button"
                    onClick={onMarkAllAsRead}
                    className="w-full py-2.5 px-3 rounded-xl bg-gray-100 hover:bg-gray-200/70 text-gray-800 text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <CheckCheck className="w-4 h-4" strokeWidth={1.85} />
                    <span>Tandai Semua Dibaca</span>
                  </button>
                )}

                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearAll}
                    className="w-full py-2.5 px-3 rounded-xl bg-gray-100 hover:bg-rose-50 text-gray-600 hover:text-rose-600 text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.85} />
                    <span>Hapus Semua</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
            <div className="flex items-start gap-3">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isPushGranted
                    ? "bg-emerald-50 text-emerald-600"
                    : isPushBlocked || isPushUnsupported
                    ? "bg-gray-100 text-gray-500"
                    : "bg-amber-50 text-amber-600"
                }`}
              >
                {isPushBlocked || isPushUnsupported ? (
                  <BellOff className="w-4.5 h-4.5" strokeWidth={1.85} />
                ) : (
                  <BellRing className="w-4.5 h-4.5" strokeWidth={1.85} />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-gray-900">
                  Notifikasi Browser
                </h3>
                <p className="text-xs text-gray-500 leading-relaxed mt-1">
                  {isPushGranted
                    ? "Pembaruan status dapur akan tampil otomatis di perangkat ini."
                    : isPushBlocked
                    ? "Izin notifikasi diblokir pada pengaturan browser Anda."
                    : isPushUnsupported
                    ? "Browser ini belum mendukung push notification."
                    : "Aktifkan notifikasi agar tetap mendapat kabar saat pesanan siap saji."}
                </p>
              </div>
            </div>

            {!isPushGranted && !isPushBlocked && !isPushUnsupported && onEnablePush && (
              <button
                type="button"
                onClick={onEnablePush}
                className="mt-4 w-full py-2.5 px-4 rounded-xl bg-[#FFD400] hover:bg-[#E6BF00] text-gray-950 text-xs font-semibold transition-colors active:scale-[0.99] cursor-pointer"
              >
                Aktifkan Notifikasi
              </button>
            )}
          </div>
        </aside>

        {/* Main Notification Feed */}
        <section
          data-ordering="notifications-list"
          aria-label="Daftar notifikasi pesanan"
          className="flex flex-col gap-3 min-w-0"
        >
          {filteredNotifications.length === 0 ? (
            <div className="bg-white rounded-2xl px-6 py-12 text-center shadow-[0_1px_4px_rgba(15,23,42,0.04)] flex flex-col items-center justify-center">
              <div className="w-16 h-16 rounded-2xl bg-gray-100 text-gray-400 flex items-center justify-center mb-4">
                <Bell className="w-7 h-7" strokeWidth={1.75} />
              </div>
              <h2 className="text-[15px] font-semibold text-gray-900">
                {notifications.length === 0
                  ? "Belum Ada Notifikasi"
                  : "Belum Ada Notifikasi pada Kategori Ini"}
              </h2>
              <p className="text-xs text-gray-500 mt-1.5 max-w-xs leading-relaxed">
                {notifications.length === 0
                  ? "Status pesanan mulai dari pembayaran hingga hidangan siap saji akan muncul di sini."
                  : "Pilih kategori lain untuk melihat riwayat pembaruan pesanan Anda."}
              </p>
              {(onExploreMenu || onBack) && notifications.length === 0 && (
                <button
                  type="button"
                  onClick={onExploreMenu || onBack}
                  className="mt-5 px-5 py-2.5 rounded-xl bg-[#FFD400] hover:bg-[#E6BF00] text-gray-950 text-xs font-semibold transition-all active:scale-95 cursor-pointer"
                >
                  Eksplorasi Menu Sekarang
                </button>
              )}
            </div>
          ) : (
            filteredNotifications.map((item) => {
              const { Icon, badgeClass } = resolveNotificationMeta(item);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNotificationClick && onNotificationClick(item)}
                  className={`w-full text-left bg-white rounded-2xl p-4 sm:p-5 shadow-[0_1px_4px_rgba(15,23,42,0.04)] hover:shadow-[0_6px_18px_rgba(15,23,42,0.06)] transition-all cursor-pointer group ${
                    item.read ? "opacity-90" : ""
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${badgeClass}`}
                    >
                      <Icon className="w-5 h-5" strokeWidth={1.85} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          {!item.read && (
                            <span
                              className="w-2 h-2 rounded-full bg-[#FFD400] shrink-0"
                              aria-label="Belum dibaca"
                            />
                          )}
                          <h2 className="text-sm font-semibold text-gray-900 leading-snug">
                            {item.title}
                          </h2>
                        </div>
                        <span className="text-xs font-medium text-gray-400 tabular-nums whitespace-nowrap shrink-0">
                          {item.time}
                        </span>
                      </div>

                      <p className="text-[13px] text-gray-600 mt-1 leading-relaxed">
                        {item.message}
                      </p>

                      {item.orderNumber && (
                        <div className="mt-3 rounded-xl bg-[#F7F8FA] px-3.5 py-2.5 flex items-center justify-between gap-3 group-hover:bg-gray-100/90 transition-colors">
                          <span className="text-xs font-medium text-gray-800 truncate min-w-0 tabular-nums">
                            Pesanan #{item.orderNumber}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-900 whitespace-nowrap shrink-0">
                            Lihat status
                            <ChevronRight
                              className="w-3.5 h-3.5 text-gray-500 group-hover:translate-x-0.5 transition-transform"
                              strokeWidth={2}
                            />
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}

          {/* Mobile Push Notification Helper */}
          <div className="bg-white rounded-2xl p-4 shadow-[0_1px_4px_rgba(15,23,42,0.04)] flex items-center justify-between gap-3 lg:hidden">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isPushGranted
                    ? "bg-emerald-50 text-emerald-600"
                    : "bg-amber-50 text-amber-600"
                }`}
              >
                {isPushBlocked || isPushUnsupported ? (
                  <BellOff className="w-4.5 h-4.5" strokeWidth={1.85} />
                ) : (
                  <BellRing className="w-4.5 h-4.5" strokeWidth={1.85} />
                )}
              </div>
              <p className="text-xs text-gray-600 leading-snug">
                {isPushGranted
                  ? "Notifikasi browser sudah aktif."
                  : isPushBlocked
                  ? "Izin notifikasi browser diblokir."
                  : isPushUnsupported
                  ? "Perangkat tidak mendukung notifikasi browser."
                  : "Aktifkan notifikasi browser untuk update saat layar mati."}
              </p>
            </div>
            {!isPushGranted && !isPushBlocked && !isPushUnsupported && onEnablePush && (
              <button
                type="button"
                onClick={onEnablePush}
                className="px-3.5 py-2 rounded-xl bg-[#FFD400] hover:bg-[#E6BF00] text-gray-950 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Aktifkan
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
