"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useCustomerAuth } from "@/components/providers/customer-auth-provider";
import {
  requestNotificationPermission,
  showLocalNotification,
  subscribeToPushNotifications,
} from "@/lib/notifications";
import { playReadyNotificationChime } from "@/lib/notification-sound";

const LEGACY_STORAGE_KEY = "mie_elon_musk_order_notifications";

function getScopedStorageKey(customerId) {
  return customerId
    ? `${LEGACY_STORAGE_KEY}:user:${customerId}`
    : `${LEGACY_STORAGE_KEY}:guest`;
}

export function useOrderNotifications() {
  const { customer, loading: authLoading } = useCustomerAuth();
  const storageKey = getScopedStorageKey(customer?.id ?? null);
  const storageKeyRef = useRef(storageKey);

  const [notifications, setNotifications] = useState([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState("default");
  const [activeToast, setActiveToast] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    storageKeyRef.current = storageKey;
  }, [storageKey]);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setActiveToast(null);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Load saved notifications strictly scoped to the active customer account (or guest)
  useEffect(() => {
    if (typeof window === "undefined" || authLoading) return;

    try {
      // Remove legacy un-scoped shared key so old notifications never leak into new accounts
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        setNotifications(Array.isArray(parsed) ? parsed : []);
      } else {
        setNotifications([]);
      }
    } catch (e) {
      console.warn("Gagal load notifikasi:", e);
      setNotifications([]);
    }

    // Clear any stale in-app toast when switching accounts
    dismissToast();

    // Check notification permission
    if ("Notification" in window) {
      setPermissionStatus(Notification.permission);
    }
  }, [storageKey, authLoading, dismissToast]);

  // Tambah notifikasi baru
  const addNotification = useCallback(
    ({ type, title, message, orderNumber, url = "/" }) => {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

      const newNotif = {
        id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        type, // 'paid' | 'cooking' | 'ready' | 'info'
        title,
        message,
        orderNumber,
        time: timeStr,
        timestamp: Date.now(),
        read: false,
        url,
      };

      const activeKey = storageKeyRef.current;
      setNotifications((prev) => {
        const updated = [newNotif, ...prev].slice(0, 20); // Simpan max 20
        try {
          localStorage.setItem(activeKey, JSON.stringify(updated));
        } catch {}
        return updated;
      });

      // Tampilkan toast pop-up in-app di atas layar (tanpa butuh izin browser)
      const isUrgent =
        type === "ready" || String(title || "").toLowerCase().includes("batal");
      const durationMs = isUrgent ? 8000 : 5000;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setActiveToast({ ...newNotif, durationMs });
      toastTimerRef.current = setTimeout(() => {
        setActiveToast((current) => (current?.id === newNotif.id ? null : current));
      }, durationMs);

      // Bunyi ding lembut khusus saat pesanan siap saji
      if (type === "ready") {
        playReadyNotificationChime();
      }

      // Tampilkan browser notification jika diizinkan
      showLocalNotification(title, message, url);

      return newNotif;
    },
    []
  );

  // Tandai sudah dibaca
  const markAsRead = useCallback((id) => {
    const activeKey = storageKeyRef.current;
    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
      try {
        localStorage.setItem(activeKey, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  // Tandai semua sudah dibaca
  const markAllAsRead = useCallback(() => {
    const activeKey = storageKeyRef.current;
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, read: true }));
      try {
        localStorage.setItem(activeKey, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  // Hapus semua notifikasi milik akun aktif
  const clearAll = useCallback(() => {
    setNotifications([]);
    try {
      localStorage.removeItem(storageKeyRef.current);
    } catch {}
  }, []);

  // Minta izin push notification
  const enablePush = useCallback(async () => {
    const perm = await requestNotificationPermission();
    setPermissionStatus(perm);
    if (perm === "granted") {
      await subscribeToPushNotifications();
      addNotification({
        type: "info",
        title: "Notifikasi Aktif!",
        message: "Kamu akan menerima update status pesanan langsung ke HP ini.",
      });
    }
    return perm;
  }, [addNotification]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return {
    notifications,
    unreadCount,
    isDrawerOpen,
    setIsDrawerOpen,
    addNotification,
    activeToast,
    dismissToast,
    markAsRead,
    markAllAsRead,
    clearAll,
    enablePush,
    permissionStatus,
  };
}
