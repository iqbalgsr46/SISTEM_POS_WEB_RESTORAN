"use client";

import React, { Suspense, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import OrderingNotificationsView from "@/components/ordering-notifications-view";
import orderingStyles from "@/components/ordering-responsive.module.css";
import { useOrderNotifications } from "@/lib/use-order-notifications";

function NotificationsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearAll,
    enablePush,
    permissionStatus,
  } = useOrderNotifications();

  const from = searchParams.get("from");
  const tableNumber = (searchParams.get("meja") || searchParams.get("table") || "").replace(/\D/g, "");

  const backHref = useMemo(() => {
    if (from === "dine-in") {
      return tableNumber ? `/dine-in?meja=${encodeURIComponent(tableNumber)}` : "/dine-in";
    }
    if (from === "takeaway") {
      return "/takeaway";
    }
    return "/takeaway";
  }, [from, tableNumber]);

  const channelBadge =
    from === "dine-in"
      ? tableNumber
        ? `Dine-In · Meja ${tableNumber.padStart(2, "0")}`
        : "Dine-In"
      : from === "takeaway"
      ? "Takeaway · Pickup Counter"
      : null;

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(backHref);
  };

  const handleNotificationClick = (item) => {
    markAsRead(item.id);
    const targetPath = item.url || (from === "dine-in" ? "/dine-in" : "/takeaway");
    const params = new URLSearchParams();
    params.set("view", "tracking");
    if (targetPath === "/dine-in" && tableNumber) {
      params.set("meja", tableNumber);
    }
    if (item.orderNumber) {
      params.set("orderId", item.orderNumber);
    }
    router.push(`${targetPath}?${params.toString()}`);
  };

  return (
    <div
      className={`${orderingStyles.shell} min-h-screen bg-[#E8E8E8] flex justify-center selection:bg-[#FFD400] selection:text-gray-950`}
    >
      <main
        data-ordering-view="notifications"
        className={`${orderingStyles.canvas} w-full max-w-[430px] min-h-screen bg-[#F5F5F5] relative flex flex-col shadow-[0_0_40px_rgba(0,0,0,0.08)]`}
        style={{
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Roboto", "Segoe UI", "Helvetica Neue", Arial, sans-serif',
        }}
      >
        <OrderingNotificationsView
          notifications={notifications}
          unreadCount={unreadCount}
          permissionStatus={permissionStatus}
          channelBadge={channelBadge}
          onBack={handleBack}
          onExploreMenu={() => router.push(backHref)}
          onClearAll={clearAll}
          onMarkAllAsRead={markAllAsRead}
          onEnablePush={enablePush}
          onNotificationClick={handleNotificationClick}
        />
      </main>
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F5F5]" />}>
      <NotificationsPageContent />
    </Suspense>
  );
}
