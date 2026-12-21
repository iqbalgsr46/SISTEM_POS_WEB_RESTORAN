/* eslint-disable @next/next/no-img-element */
"use client";

import { useCatalogRefresh } from "@/lib/use-catalog-refresh";
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { getMenuCategories, requestRestaurant } from "@/lib/restaurant-api";
import { formatShortCategoryName } from "@/lib/utils";
import DigitalReceipt from "@/components/digital-receipt";
import OrderingQrisSimulationModal from "@/components/ordering-qris-simulation-modal";
import PosLiveClock from "@/components/pos/pos-live-clock";
import PosShiftModal from "@/components/pos/pos-shift-modal";
import { formatDisplayMenuName, ORDERING_COPY } from "@/lib/ordering-language";
import styles from "./pos.module.css";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Clock3,
  Receipt,
  History,
  UtensilsCrossed,
  CheckCircle2,
  Printer,
  Banknote,
  QrCode,
  RefreshCw,
  X,
  ChevronRight,
  Home,
  LogOut,
  Pencil,
} from "lucide-react";

const DEFAULT_PLACEHOLDER = "/images/silver-mountain-placeholder.svg";
const IS_QRIS_SIMULATION_ENABLED =
  process.env.NEXT_PUBLIC_QRIS_SIMULATION === "true" ||
  process.env.NODE_ENV !== "production";

function isCashPaymentMethod(method) {
  const upper = String(method || "").toUpperCase();
  return upper === "CASH" || upper === "TUNAI";
}

function getJakartaTodayYmd() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function toJakartaYmd(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function formatOrderDateTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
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

function isDineInOrder(order) {
  return order?.source === "Dine-In" || Boolean(order?.tableNumber);
}

function isTakeawayOrder(order) {
  return (
    order?.source === "Takeaway" ||
    (order?.source === "Kasir Fisik" && !order?.tableNumber)
  );
}

function isMeaningfulOrderNote(note) {
  const trimmed = String(note || "").trim();
  if (!trimmed) return false;
  if (/^takeaway kasir$/i.test(trimmed)) return false;
  if (/^dine-in meja\s+\d+$/i.test(trimmed)) return false;
  return true;
}

export function resolveDishImage(_name, currentImage) {
  return currentImage || DEFAULT_PLACEHOLDER;
}

function stripLeadingQty(name) {
  return String(name || "").trim().replace(/^\d+\s*x\s+/i, "").trim();
}

function formatCategoryLabel(rawTitle, id) {
  const short = formatShortCategoryName(rawTitle || "");
  if (
    String(id || "").toLowerCase().includes("snack") ||
    String(id || "").toLowerCase().includes("camil")
  ) {
    return "Camilan";
  }
  return short.replace(/cemilan/gi, "Camilan");
}

function getSmartQuickCashAmounts(grandTotal) {
  if (!grandTotal || grandTotal <= 0) return [];
  const next50k = Math.ceil(grandTotal / 50000) * 50000;
  const next100k = Math.ceil(grandTotal / 100000) * 100000;
  const candidates = [
    grandTotal,
    20000,
    50000,
    100000,
    150000,
    200000,
    next50k,
    next50k + 50000,
    next100k,
    next100k + 100000,
    Math.ceil(grandTotal / 500000) * 500000,
  ]
    .filter((amt) => amt >= grandTotal)
    .sort((a, b) => a - b);

  const unique = [];
  for (const amt of candidates) {
    if (!unique.includes(amt)) unique.push(amt);
    if (unique.length === 4) break;
  }
  return unique;
}

function formatQuickCashLabel(amt, grandTotal, idx) {
  if (idx === 0 && amt === grandTotal) return "Pas";
  if (amt >= 1000000 && amt % 1000000 === 0) return `${amt / 1000000}jt`;
  if (amt % 1000 === 0) return `${amt / 1000}rb`;
  return `Rp${amt.toLocaleString("id-ID")}`;
}

function formatOrdersBadge(count) {
  if (count <= 0) return "";
  return count > 99 ? "99+" : String(count);
}

const PosOrderItemRow = React.memo(function PosOrderItemRow({
  item,
  isNoteOpen,
  onToggleNote,
  onUpdateQty,
  onUpdateNote,
  onRemove,
}) {
  const noteInputRef = useRef(null);

  useEffect(() => {
    if (isNoteOpen && noteInputRef.current) {
      const timer = setTimeout(() => {
        noteInputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isNoteOpen]);

  const trimmedNote = String(item.note || "").trim();

  return (
    <div className="py-3 space-y-2">
      {/* Baris atas: Thumbnail, Nama & Harga Satuan, Total Item */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-lg bg-[#17181F] p-0.5 shrink-0 overflow-hidden border border-[#30313D]">
            <Image
              src={item.image || DEFAULT_PLACEHOLDER}
              alt={formatDisplayMenuName(item.name)}
              width={40}
              height={40}
              unoptimized
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h5 className="text-[13px] font-semibold text-[#F8F9FC] leading-snug line-clamp-2">
              {formatDisplayMenuName(item.name)}
            </h5>
            <span className="text-[11px] font-medium text-[#A1A1B0] tabular-nums block mt-0.5">
              Rp{item.price.toLocaleString("id-ID")} / porsi
            </span>
            {!isNoteOpen && trimmedNote && (
              <button
                type="button"
                onClick={() => onToggleNote(item.id)}
                className="mt-1 text-left text-[11px] text-[#FFD600]/90 hover:text-[#FFD600] leading-snug line-clamp-2 cursor-pointer"
                title="Klik untuk mengedit catatan"
              >
                Catatan: {trimmedNote}
              </button>
            )}
          </div>
        </div>

        <span className="text-[13px] font-semibold text-[#F8F9FC] text-right tabular-nums whitespace-nowrap shrink-0 pt-0.5">
          Rp{(item.price * item.qty).toLocaleString("id-ID")}
        </span>
      </div>

      {/* Baris kontrol touchscreen: Stepper − qty +, Toggle Catatan, Hapus */}
      <div className="flex items-center justify-between gap-2 pl-[50px]">
        <div className="inline-flex items-center rounded-xl bg-[#21212F] border border-[#30313D] overflow-hidden">
          <button
            type="button"
            onClick={() => onUpdateQty(item.id, -1)}
            aria-label={`Kurangi ${formatDisplayMenuName(item.name)}`}
            className="w-10 h-9 flex items-center justify-center text-[#A1A1B0] hover:bg-[#292A35] hover:text-[#F8F9FC] active:scale-95 transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="min-w-[28px] h-9 flex items-center justify-center text-xs font-semibold text-[#F8F9FC] tabular-nums border-x border-[#30313D]">
            {item.qty}
          </span>
          <button
            type="button"
            onClick={() => onUpdateQty(item.id, 1)}
            aria-label={`Tambah ${formatDisplayMenuName(item.name)}`}
            className="w-10 h-9 flex items-center justify-center text-[#F8F9FC] hover:bg-[#292A35] active:scale-95 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleNote(item.id)}
            aria-label={isNoteOpen ? "Tutup catatan" : "Tambah atau edit catatan"}
            aria-expanded={isNoteOpen}
            title={trimmedNote ? "Edit catatan" : "Tambah catatan"}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors active:scale-95 cursor-pointer ${
              isNoteOpen || trimmedNote
                ? "text-[#FFD600] bg-[#FFD600]/10 hover:bg-[#FFD600]/15"
                : "text-[#A1A1B0] hover:text-[#F8F9FC] hover:bg-[#292A35]"
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onRemove(item.id)}
            title="Hapus item"
            aria-label={`Hapus ${formatDisplayMenuName(item.name)}`}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#A1A1B0] hover:text-[#FB7185] hover:bg-[#F43F5E]/10 active:scale-95 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Expandable Notes Input (smooth CSS grid accordion, data preserved on collapse) */}
      <div
        className={`${styles.notesAccordion} ${isNoteOpen ? styles.notesAccordionOpen : ""}`}
        aria-hidden={!isNoteOpen}
      >
        <div className={styles.notesInner}>
          <div className="pl-[50px] pt-0.5 flex items-center gap-1.5">
            <input
              ref={noteInputRef}
              type="text"
              tabIndex={isNoteOpen ? 0 : -1}
              value={item.note || ""}
              onChange={(e) => onUpdateNote(item.id, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "Escape") {
                  e.preventDefault();
                  onToggleNote(item.id);
                }
              }}
              placeholder="Catatan (mis. Level 3, es sedikit)"
              className="flex-1 min-w-0 h-9 bg-[#17181F] text-xs text-[#F8F9FC] placeholder-[#A1A1B0]/70 px-3 rounded-xl border border-[#30313D] focus:outline-none focus-visible:outline-none focus:border-[#FFD600]"
            />
            {trimmedNote && (
              <button
                type="button"
                tabIndex={isNoteOpen ? 0 : -1}
                onClick={() => onUpdateNote(item.id, "")}
                aria-label="Hapus teks catatan"
                title="Hapus catatan"
                className="w-8 h-9 rounded-lg flex items-center justify-center text-[#A1A1B0] hover:text-[#FB7185] hover:bg-[#F43F5E]/10 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export default function PosPage({ initialCart = [] } = {}) {
  const { data: session, status } = useSession();
  const isAuthChecking = status === "loading";
  const catalogScrollRef = useRef(null);
  const categoryBarRef = useRef(null);
  const categoryBtnRefs = useRef({});
  const [underlineStyle, setUnderlineStyle] = useState({ left: 0, width: 0, ready: false });

  const cashierUser = useMemo(() => {
    const acc = session?.user?.account;
    return {
      name: acc?.name || session?.user?.name || "Kasir",
      identifier: acc?.username ? `@${acc.username}` : acc?.email || session?.user?.email || "",
      role: acc?.role || "cashier",
      image: session?.user?.image || null,
    };
  }, [session]);

  // UI Tabs & Filters
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [openNoteIds, setOpenNoteIds] = useState(() => new Set());
  // Database-backed single daily shift state (/api/shifts)
  const autoShiftStartedRef = useRef(false);
  const isClosingForLogoutRef = useRef(false);
  const [shiftData, setShiftData] = useState({
    activeShift: null,
    activeSummary: null,
    recentShifts: [],
    activeOrderCount: 0,
    unpaidCashCount: 0,
  });
  const [isShiftSubmitting, setIsShiftSubmitting] = useState(false);
  const [shiftError, setShiftError] = useState("");
  const activeShift = shiftData.activeShift;
  const isShiftActive = Boolean(activeShift);

  // Cart & Catalog State
  const [categories, setCategories] = useState([]);
  const [cart, setCart] = useState(initialCart);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [dishes, setDishes] = useState([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState("");
  const [menuRetry, setMenuRetry] = useState(0);
  useCatalogRefresh(setMenuRetry);

  useEffect(() => {
    let mounted = true;
    if (menuRetry === 0) setMenuLoading(true);
    setMenuError("");
    getMenuCategories("pos")
      .then(({ data }) => {
        if (!mounted) return;
        setCategories([
          { id: "all", name: "Semua Menu" },
          ...data.map((category) => ({
            id: category.id,
            name: formatCategoryLabel(category.title || category.name, category.id),
          })),
        ]);
        setDishes(
          data.flatMap((category) =>
            category.items.map((item) => ({
              ...item,
              code: item.code || item.id,
              category: category.id,
              categoryName: formatCategoryLabel(category.title || category.name, category.id),
              desc: item.shortDesc || item.description || "",
              image: item.image || DEFAULT_PLACEHOLDER,
              available: item.available !== false,
              stock: item.available === false ? "Habis" : "Tersedia",
              menuItemId: item.id,
            }))
          )
        );
      })
      .catch((error) => {
        if (mounted) setMenuError(error.message || "Gagal memuat katalog menu.");
      })
      .finally(() => {
        if (mounted) setMenuLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [menuRetry]);

  // Keep sliding underline aligned with active category tab
  useEffect(() => {
    const updateUnderline = () => {
      const btn = categoryBtnRefs.current[selectedCategory];
      const bar = categoryBarRef.current;
      if (!btn || !bar) return;
      setUnderlineStyle({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        ready: true,
      });
    };

    updateUnderline();
    window.addEventListener("resize", updateUnderline);
    return () => window.removeEventListener("resize", updateUnderline);
  }, [selectedCategory, categories, activeTab]);

  // Order details use active database tables, never a fixed range.
  const [orderType, setOrderType] = useState("Dine-In");
  const [tableNumber, setTableNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [cashTendered, setCashTendered] = useState(0);

  // Live Orders & Live Tables from database
  const [liveOrders, setLiveOrders] = useState([]);
  const [liveTables, setLiveTables] = useState([]);
  const [tableError, setTableError] = useState("");
  const [syncError, setSyncError] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState("");
  const [orderFilter, setOrderFilter] = useState("all");
  const [orderDateScope, setOrderDateScope] = useState("today"); // "today" | "all" | "custom"
  const [customOrderDate, setCustomOrderDate] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [historyMethodFilter, setHistoryMethodFilter] = useState("all");
  const [historyStatusFilter, setHistoryStatusFilter] = useState("all");

  // Modals & Action Guards
  const [showTablePicker, setShowTablePicker] = useState(false);
  const [cleaningTableToFree, setCleaningTableToFree] = useState(null);
  const [isUpdatingTable, setIsUpdatingTable] = useState(false);
  const [printedReceipt, setPrintedReceipt] = useState(null);
  const [receiptSource, setReceiptSource] = useState("checkout"); // "checkout" | "history"
  const [printMode, setPrintMode] = useState("receipt"); // "receipt" | "shift"
  const [confirmingPaymentId, setConfirmingPaymentId] = useState(null);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [orderToCancel, setOrderToCancel] = useState(null);
  const [isCancellingOrder, setIsCancellingOrder] = useState(false);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [qrisModalOpen, setQrisModalOpen] = useState(false);
  const [qrisModalSession, setQrisModalSession] = useState(0);
  const [qrisModalError, setQrisModalError] = useState("");

  useEffect(() => {
    const onAfterPrint = () => setPrintMode("receipt");
    window.addEventListener("afterprint", onAfterPrint);
    return () => window.removeEventListener("afterprint", onAfterPrint);
  }, []);

  // Close open dialogs on Escape (top-most first)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (qrisModalOpen) return;
      if (orderToCancel && !isCancellingOrder) setOrderToCancel(null);
      else if (cleaningTableToFree && !isUpdatingTable) setCleaningTableToFree(null);
      else if (showTablePicker) setShowTablePicker(false);
      else if (showShiftModal) setShowShiftModal(false);
      else if (showLogoutModal && !isLoggingOut) setShowLogoutModal(false);
      else if (printedReceipt) setPrintedReceipt(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    qrisModalOpen,
    orderToCancel,
    isCancellingOrder,
    cleaningTableToFree,
    isUpdatingTable,
    showTablePicker,
    showShiftModal,
    showLogoutModal,
    isLoggingOut,
    printedReceipt,
  ]);

  const handleLogout = useCallback(async () => {
    isClosingForLogoutRef.current = true;
    setIsLoggingOut(true);
    try {
      if (shiftData.activeShift?.id) {
        await requestRestaurant("shifts", {
          method: "PATCH",
          body: {
            id: shiftData.activeShift.id,
            actualCash: Number(
              shiftData.activeSummary?.expectedCash ?? shiftData.activeShift.openingCash ?? 500000
            ),
            handoverNotes: "",
          },
        }).catch(() => {});
      }
      await signOut({ redirect: true, callbackUrl: "/staff/login?logged_out=1" });
    } catch {
      window.location.href = "/staff/login?logged_out=1";
    }
  }, [shiftData.activeShift, shiftData.activeSummary]);

  const [toastMessage, setToastMessage] = useState("");
  const toastTimerRef = useRef(null);
  const showToast = useCallback((msg) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => setToastMessage(""), 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const [todayOrders, setTodayOrders] = useState([]);

  const fetchLiveOrders = useCallback(async () => {
    try {
      setIsSyncing(true);
      const todayYmd = getJakartaTodayYmd();

      const ordersRequests =
        orderDateScope === "all"
          ? [fetch("/api/orders"), fetch(`/api/orders?date=${todayYmd}`)]
          : orderDateScope === "custom" && customOrderDate
            ? [
                fetch(`/api/orders?date=${encodeURIComponent(customOrderDate)}`),
                fetch(`/api/orders?date=${todayYmd}`),
              ]
            : [
                fetch(`/api/orders?date=${todayYmd}`),
                fetch("/api/orders?status=active"),
              ];

      const [resPrimary, resSecondary, resTables, resShifts] = await Promise.all([
        ...ordersRequests,
        fetch("/api/tables"),
        fetch("/api/shifts"),
      ]);

      if (resPrimary.ok) {
        const primaryData = await resPrimary.json();
        const primaryList = Array.isArray(primaryData) ? primaryData : [];
        let secondaryList = [];
        if (resSecondary.ok) {
          const secData = await resSecondary.json();
          secondaryList = Array.isArray(secData) ? secData : [];
        }

        if (orderDateScope === "today") {
          const merged = new Map();
          for (const item of [...primaryList, ...secondaryList]) {
            if (item && item.id) merged.set(item.id, item);
          }
          const sorted = Array.from(merged.values()).sort((a, b) => {
            const ta = new Date(a.createdAt || 0).getTime();
            const tb = new Date(b.createdAt || 0).getTime();
            return tb - ta;
          });
          setLiveOrders(sorted);
          setTodayOrders(primaryList);
        } else {
          setLiveOrders(primaryList);
          if (resSecondary.ok) setTodayOrders(secondaryList);
        }

        setSyncError("");
        const now = new Date();
        setLastSyncTime(
          now.toLocaleTimeString("id-ID", {
            timeZone: "Asia/Jakarta",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
          }).replace(/:/g, ".") + " WIB"
        );
      } else {
        setSyncError(`Gagal sinkronisasi pesanan (HTTP ${resPrimary.status})`);
      }

      if (resTables.ok) {
        const tData = await resTables.json();
        if (!Array.isArray(tData)) throw new Error("Format daftar meja tidak valid.");
        setLiveTables(tData);
        setTableError("");
        setTableNumber((current) =>
          tData.some((table) => table.number === current && table.status !== "cleaning")
            ? current
            : ""
        );
      } else {
        setTableError("Gagal memuat meja. Coba sinkronisasi kembali.");
      }
      if (resShifts.ok) {
        const sData = await resShifts.json();
        const currentActive = sData.activeShift || null;
        if (
          !currentActive &&
          !autoShiftStartedRef.current &&
          !isClosingForLogoutRef.current
        ) {
          autoShiftStartedRef.current = true;
          requestRestaurant("shifts", {
            method: "POST",
            body: { openingCash: 500000, shiftLabel: "Shift Harian" },
          })
            .then((started) => {
              if (started?.shift) {
                setShiftData((prev) => ({
                  ...prev,
                  activeShift: started.shift,
                  activeSummary: started.summary || null,
                }));
              }
            })
            .catch(() => {
              // ignore duplicate/transient start error; next poll syncs real DB state
            });
        }
        setShiftData({
          activeShift: currentActive,
          activeSummary: sData.activeSummary || null,
          recentShifts: Array.isArray(sData.recentShifts) ? sData.recentShifts : [],
          activeOrderCount: Number(sData.activeOrderCount || 0),
          unpaidCashCount: Number(sData.unpaidCashCount || 0),
        });
      }
    } catch (err) {
      setSyncError("Koneksi terputus. Mencoba ulang otomatis...");
      setTableError("Gagal memuat meja. Periksa koneksi layanan.");
      console.error("Gagal sinkronisasi pesanan kasir:", err);
    } finally {
      setIsSyncing(false);
    }
  }, [orderDateScope, customOrderDate]);

  const handleCloseShift = async ({ actualCash, handoverNotes }) => {
    if (isShiftSubmitting) return;
    isClosingForLogoutRef.current = true;
    setIsShiftSubmitting(true);
    setShiftError("");
    try {
      if (activeShift?.id) {
        await requestRestaurant("shifts", {
          method: "PATCH",
          body: {
            id: activeShift.id,
            actualCash,
            handoverNotes,
          },
        });
      }
      setShowShiftModal(false);
      await signOut({ redirect: true, callbackUrl: "/staff/login?logged_out=1" });
    } catch (err) {
      isClosingForLogoutRef.current = false;
      setShiftError(err.message || "Gagal menutup shift");
    } finally {
      setIsShiftSubmitting(false);
    }
  };

  useEffect(() => {
    fetchLiveOrders();
    const interval = setInterval(fetchLiveOrders, 3000);
    return () => clearInterval(interval);
  }, [fetchLiveOrders]);

  // Price Calculations (Pajak Resto 10%, sinkron dengan OrderService.php)
  const subtotal = useMemo(
    () => cart.reduce((acc, it) => acc + it.price * it.qty, 0),
    [cart]
  );
  const tax = useMemo(
    () => (cart.length > 0 ? Math.round(subtotal * 0.1) : 0),
    [subtotal, cart.length]
  );
  const grandTotal = useMemo(() => subtotal + tax, [subtotal, tax]);
  const isCashInsufficient =
    paymentMethod === "CASH" && cart.length > 0 && cashTendered < grandTotal;
  const changeDue = Math.max(0, cashTendered - grandTotal);
  const quickCashAmounts = useMemo(
    () => getSmartQuickCashAmounts(grandTotal),
    [grandTotal]
  );

  const filteredDishes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dishes.filter((dish) => {
      const matchCategory = selectedCategory === "all" || dish.category === selectedCategory;
      const matchSearch =
        !q ||
        dish.name.toLowerCase().includes(q) ||
        (dish.categoryName && dish.categoryName.toLowerCase().includes(q));
      return matchCategory && matchSearch;
    });
  }, [dishes, selectedCategory, searchQuery]);

  const activeCustomerOrdersCount = useMemo(
    () => liveOrders.filter((o) => o.status === "COOKING" || o.status === "READY").length,
    [liveOrders]
  );

  // Trigger badge pop animation only when order count increases
  const prevOrdersCountRef = useRef(activeCustomerOrdersCount);
  const [badgePopKey, setBadgePopKey] = useState(0);
  useEffect(() => {
    if (activeCustomerOrdersCount > prevOrdersCountRef.current) {
      setBadgePopKey((k) => k + 1);
    }
    prevOrdersCountRef.current = activeCustomerOrdersCount;
  }, [activeCustomerOrdersCount]);

  const filteredLiveOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return liveOrders.filter((o) => {
      if (orderFilter === "active" && !(o.status === "COOKING" || o.status === "READY")) {
        return false;
      }
      if (orderFilter === "unpaid") {
        const isUnpaidCash =
          isCashPaymentMethod(o.paymentMethod) &&
          String(o.paymentStatus || "").toUpperCase() !== "PAID" &&
          o.status !== "CANCELLED";
        if (!isUnpaidCash) return false;
      }
      if (orderFilter === "Dine-In" && !isDineInOrder(o)) return false;
      if (orderFilter === "Takeaway" && !isTakeawayOrder(o)) return false;

      if (q) {
        const hay = [
          o.ticketNumber,
          o.customerName,
          o.tableNumber ? `meja ${o.tableNumber}` : "",
          o.source,
          ...(o.items || []).map((it) => it.name),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [liveOrders, orderFilter, orderSearch]);

  const filteredHistoryOrders = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return liveOrders.filter((o) => {
      const isCash = isCashPaymentMethod(o.paymentMethod);
      const isPaid = String(o.paymentStatus || "").toUpperCase() === "PAID";
      const isCancelled = o.status === "CANCELLED";

      if (historyMethodFilter === "CASH" && !isCash) return false;
      if (historyMethodFilter === "QRIS" && isCash) return false;

      if (historyStatusFilter === "paid" && (!isPaid || isCancelled)) return false;
      if (historyStatusFilter === "unpaid_cash" && (!isCash || isPaid || isCancelled)) {
        return false;
      }
      if (historyStatusFilter === "cancelled" && !isCancelled) return false;

      if (q) {
        const hay = [
          o.ticketNumber,
          o.customerName,
          o.tableNumber ? `meja ${o.tableNumber}` : "",
          o.source,
          ...(o.items || []).map((it) => it.name),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [liveOrders, historySearch, historyMethodFilter, historyStatusFilter]);

  useEffect(() => {
    if (catalogScrollRef.current) {
      catalogScrollRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  const handleAddToCart = useCallback(
    (dish) => {
      if (dish.available === false) return;
      setCart((prev) => {
        const existing = prev.find((it) => it.menuItemId === dish.id);
        if (existing) {
          return prev.map((it) =>
            it.menuItemId === dish.id ? { ...it, qty: it.qty + 1 } : it
          );
        }
        return [
          ...prev,
          {
            id: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            menuItemId: dish.id,
            name: dish.name,
            price: dish.price,
            qty: 1,
            image: resolveDishImage(dish.name, dish.image),
            note: "",
          },
        ];
      });
      showToast(`${formatDisplayMenuName(dish.name)} ditambahkan`);
    },
    [showToast]
  );

  const handleDecrementDish = useCallback((dish) => {
    setCart((prev) =>
      prev
        .map((it) => {
          if (it.menuItemId === dish.id) {
            const nextQty = it.qty - 1;
            return nextQty > 0 ? { ...it, qty: nextQty } : null;
          }
          return it;
        })
        .filter(Boolean)
    );
  }, []);

  const handleUpdateQty = useCallback((itemId, delta) => {
    setCart((prev) =>
      prev
        .map((it) => {
          if (it.id === itemId) {
            const nextQty = it.qty + delta;
            return nextQty > 0 ? { ...it, qty: nextQty } : null;
          }
          return it;
        })
        .filter(Boolean)
    );
  }, []);

  const handleUpdateNote = useCallback((itemId, noteVal) => {
    setCart((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, note: noteVal } : it))
    );
  }, []);

  const handleToggleNote = useCallback((itemId) => {
    setOpenNoteIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }, []);

  const handleRemoveFromCart = useCallback(
    (itemId) => {
      setCart((prev) => prev.filter((it) => it.id !== itemId));
      setOpenNoteIds((prev) => {
        if (!prev.has(itemId)) return prev;
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
      showToast("Item dihapus");
    },
    [showToast]
  );

  const handleClearCart = () => {
    setCart([]);
    setOpenNoteIds(new Set());
    setCashTendered(0);
    setCustomerName("");
    setTableNumber("");
    showToast("Keranjang dikosongkan");
  };

  const submitCashierOrder = async () => {
    const trimmedCustomerName = customerName.trim();
    setIsSubmittingOrder(true);
    setQrisModalError("");
    try {
      const formattedTableNumber =
        orderType === "Dine-In" ? String(tableNumber).padStart(2, "0") : null;
      const resolvedCustomerName =
        orderType === "Dine-In"
          ? trimmedCustomerName && trimmedCustomerName !== "Pelanggan"
            ? `${trimmedCustomerName} · Meja ${formattedTableNumber}`
            : `Meja ${formattedTableNumber}`
          : trimmedCustomerName;

      const payload = {
        source: "Kasir Fisik",
        tableNumber: formattedTableNumber,
        customerName: resolvedCustomerName,
        paymentMethod: paymentMethod === "CASH" ? "CASH" : "QRIS",
        notes:
          orderType === "Dine-In"
            ? `Dine-In Meja ${formattedTableNumber}`
            : "Takeaway Kasir",
        items: cart.map((it) => ({
          menu_item_id: it.menuItemId || it.id,
          quantity: Number(it.qty) || 1,
          selected_variants: [],
          notes: it.note?.trim() || null,
        })),
      };

      const result = await requestRestaurant("orders", {
        method: "POST",
        body: payload,
      });

      const finalTicket = result.ticketNumber;

      setReceiptSource("checkout");
      setPrintedReceipt({
        id: result.id,
        orderNumber: result.orderNumber || result.id,
        ticketNumber: finalTicket,
        createdAt: result.createdAt || new Date().toISOString(),
        source: result.source || "Kasir Fisik",
        orderMode: orderType === "Dine-In" ? "dine_in" : "takeaway",
        orderType,
        tableNumber: result.tableNumber ?? formattedTableNumber,
        customerName: result.customerName || resolvedCustomerName,
        items: result.items.map((it) => ({ ...it })),
        subtotal: result.subtotal,
        serviceFee: result.serviceFee ?? 0,
        taxAmount: result.taxAmount ?? 0,
        totalAmount: result.totalAmount,
        grandTotal: result.totalAmount,
        cashTendered: paymentMethod === "CASH" ? cashTendered : undefined,
        changeDue:
          paymentMethod === "CASH"
            ? Math.max(0, cashTendered - result.totalAmount)
            : 0,
        paymentMethod: result.paymentMethod,
        paymentStatus: result.paymentStatus,
        cashierName: cashierUser.name,
      });

      setQrisModalOpen(false);
      setQrisModalError("");
      setCart([]);
      setOpenNoteIds(new Set());
      setCashTendered(0);
      setCustomerName("");
      setTableNumber("");
      showToast(`Pesanan #${finalTicket} berhasil disimpan!`);
      await fetchLiveOrders();
    } catch (err) {
      console.error("Gagal memproses pesanan:", err);
      const errMsg = err.message || "Gagal memproses transaksi";
      if (qrisModalOpen) setQrisModalError(errMsg);
      showToast(errMsg);
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleCashierCheckout = async () => {
    if (cart.length === 0) {
      showToast("Pilih menu terlebih dahulu!");
      return;
    }

    if (
      orderType === "Dine-In" &&
      !liveTables.some(
        (table) => table.number === tableNumber && table.status !== "cleaning"
      )
    ) {
      showToast("Pilih nomor meja terlebih dahulu!");
      setShowTablePicker(true);
      return;
    }

    const trimmedCustomerName = customerName.trim();
    if (orderType === "Takeaway" && !trimmedCustomerName) {
      showToast("Isi nama pelanggan terlebih dahulu!");
      return;
    }

    if (paymentMethod === "CASH" && cashTendered < grandTotal) {
      showToast("Nominal tunai kurang dari total tagihan!");
      return;
    }

    if (paymentMethod === "QRIS" && IS_QRIS_SIMULATION_ENABLED) {
      setQrisModalError("");
      setQrisModalSession((prev) => prev + 1);
      setQrisModalOpen(true);
      return;
    }

    await submitCashierOrder();
  };

  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    if (updatingOrderId) return;
    setUpdatingOrderId(orderId);
    try {
      await requestRestaurant("orders", {
        method: "PATCH",
        body: { id: orderId, status: newStatus },
      });
      const label =
        newStatus === "READY"
          ? "Siap Saji"
          : newStatus === "COMPLETED"
            ? "Selesai"
            : newStatus === "CANCELLED"
              ? "Dibatalkan"
              : newStatus;
      showToast(`Status pesanan diperbarui menjadi ${label}`);
      await fetchLiveOrders();
    } catch (err) {
      showToast(err.message || "Gagal memperbarui status");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleConfirmCancelOrder = async () => {
    if (!orderToCancel || isCancellingOrder) return;
    setIsCancellingOrder(true);
    try {
      await requestRestaurant("orders", {
        method: "PATCH",
        body: { id: orderToCancel.id, status: "CANCELLED" },
      });
      showToast(`Pesanan #${orderToCancel.ticketNumber} dibatalkan`);
      setOrderToCancel(null);
      await fetchLiveOrders();
    } catch (err) {
      showToast(err.message || "Gagal membatalkan pesanan");
    } finally {
      setIsCancellingOrder(false);
    }
  };

  const handleConfirmFreeTable = async () => {
    if (!cleaningTableToFree || isUpdatingTable) return;
    setIsUpdatingTable(true);
    try {
      await requestRestaurant("tables", {
        method: "PATCH",
        body: { id: cleaningTableToFree.id, status: "available" },
      });
      showToast(`Meja ${cleaningTableToFree.number} ditandai kosong & siap pakai`);
      setCleaningTableToFree(null);
      await fetchLiveOrders();
    } catch (err) {
      showToast(err.message || "Gagal memperbarui status meja");
    } finally {
      setIsUpdatingTable(false);
    }
  };

  const handleConfirmPayment = async (orderId) => {
    if (confirmingPaymentId) return;
    setConfirmingPaymentId(orderId);
    try {
      await requestRestaurant("orders", {
        method: "PATCH",
        body: { id: orderId, paymentStatus: "PAID" },
      });
      showToast("Pembayaran tunai berhasil dikonfirmasi Lunas!");
      await fetchLiveOrders();
    } catch (err) {
      showToast(err.message || "Gagal mengonfirmasi pembayaran");
    } finally {
      setConfirmingPaymentId(null);
    }
  };

  const openReceiptForOrder = (order) => {
    setReceiptSource("history");
    setPrintedReceipt({
      id: order.id,
      orderNumber: order.orderNumber || order.id,
      ticketNumber: order.ticketNumber,
      createdAt: order.createdAt,
      source: order.source,
      orderMode: order.tableNumber ? "dine_in" : "takeaway",
      orderType: order.tableNumber ? "Dine-In" : "Takeaway",
      tableNumber: order.tableNumber,
      customerName: order.customerName,
      items: (order.items || []).map((it) => ({
        ...it,
        name: stripLeadingQty(it.name),
      })),
      subtotal: order.subtotal,
      serviceFee: order.serviceFee ?? 0,
      taxAmount: order.taxAmount ?? 0,
      totalAmount: order.totalAmount ?? 0,
      grandTotal: order.totalAmount ?? 0,
      paymentMethod: order.paymentMethod || "QRIS",
      paymentStatus: order.paymentStatus,
      cashierName: order.source === "Kasir Fisik" ? cashierUser.name : undefined,
    });
  };

  if (isAuthChecking) {
    return (
      <div className="h-[100dvh] w-full bg-[#17181F] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#FFD600] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const navItems = [
    { id: "Dashboard", label: "Menu", icon: Home },
    {
      id: "Pesanan Kasir",
      label: "Pesanan",
      icon: UtensilsCrossed,
      badge: activeCustomerOrdersCount,
    },
    { id: "Riwayat Struk", label: "Riwayat", icon: History },
    { id: "Tagihan Kasir", label: "Omset", icon: Receipt },
    { id: "Pengaturan Shift", label: "Shift", icon: Clock3 },
  ];

  const isCatalogView = activeTab === "Dashboard";
  const badgeLabel = formatOrdersBadge(activeCustomerOrdersCount);
  const totalCartQty = cart.reduce((acc, it) => acc + it.qty, 0);

  const unpaidCount = liveOrders.filter(
    (o) =>
      isCashPaymentMethod(o.paymentMethod) &&
      String(o.paymentStatus || "").toUpperCase() !== "PAID" &&
      o.status !== "CANCELLED"
  ).length;

  return (
    <div
      data-lenis-prevent="true"
      className="h-[100dvh] w-full bg-[#17181F] text-[#F8F9FC] font-sans antialiased flex overflow-hidden select-none"
    >
      {/* Toast Notifikasi (pojok bawah agar tidak menimpa search bar) */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#21212F] text-[#F8F9FC] text-xs font-medium px-4 py-2.5 rounded-full flex items-center gap-2 border border-[#30313D] shadow-lg pointer-events-none print:hidden"
        >
          <CheckCircle2 className="w-4 h-4 text-[#FFD600] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ========================================================= */}
      {/* 1. SIDEBAR KIRI: COMPACT RAIL (LOGO 52px, BADGE, SHIFT)   */}
      {/* ========================================================= */}
      <aside
        data-lenis-prevent="true"
        className="w-[88px] shrink-0 bg-[#1B1A26] border-r border-[#30313D] flex flex-col justify-between py-4 px-2 h-full overflow-hidden print:hidden"
      >
        <div className="space-y-5">
          {/* Logo Resmi Mie Elon Musk ~54px (auto-crop rapat + ring kuning) */}
          <Link href="/" className="block text-center group" title="Beranda Mie Elon Musk">
            <div className="w-[54px] h-[54px] rounded-full bg-white mx-auto ring-2 ring-[#FFD600] shadow-[0_4px_14px_rgba(255,214,0,0.22)] transition-transform duration-200 group-hover:scale-[1.03] overflow-hidden flex items-center justify-center">
              <Image
                src="/images/logo-mie-elon-musk-bw.jpg"
                alt="Logo Mie Elon Musk"
                width={54}
                height={54}
                unoptimized
                className="w-full h-full object-cover scale-[1.18]"
              />
            </div>
          </Link>

          {/* Navigasi Vertikal */}
          <nav className="space-y-2" aria-label="Menu navigasi kasir">
            {navItems.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const showBadge = typeof tab.badge === "number" && tab.badge > 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full py-2.5 px-1 rounded-[16px] flex flex-col items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                    isActive
                      ? "bg-[#FFD600] text-[#17181F]"
                      : "text-[#A1A1B0] hover:text-[#F8F9FC] hover:bg-[#292A35]"
                  }`}
                >
                  <span className="relative inline-flex items-center justify-center">
                    <Icon
                      className="w-[22px] h-[22px]"
                      strokeWidth={isActive ? 2.1 : 1.85}
                    />
                    {showBadge && (
                      <span
                        key={`badge-${badgePopKey}`}
                        className={`absolute -top-2 -right-3 min-w-[20px] h-[20px] px-1 rounded-full border-2 border-[#1B1A26] text-[10px] font-bold flex items-center justify-center tabular-nums leading-none ${
                          isActive
                            ? "bg-[#17181F] text-[#FFD600]"
                            : "bg-[#FFD600] text-[#17181F]"
                        } ${badgePopKey > 0 ? styles.badgePop : ""}`}
                      >
                        {badgeLabel}
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-[12px] leading-none ${
                      isActive ? "font-semibold" : "font-medium"
                    }`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Profil Kasir + Keluar */}
        <div className="w-full border-t border-[#30313D] pt-3 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setShowShiftModal(true)}
            className="w-10 h-10 rounded-full relative cursor-pointer border border-[#30313D] flex items-center justify-center bg-[#21212F] hover:border-[#FFD600] transition-colors"
            title={`${cashierUser.name}${cashierUser.identifier ? ` (${cashierUser.identifier})` : ""} - ${isShiftActive ? "Shift Aktif" : "Belum Aktif"}`}
          >
            {cashierUser.image ? (
              <img
                src={cashierUser.image}
                alt={cashierUser.name}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <span className="text-xs font-bold text-[#FFD600]">
                {cashierUser.name.slice(0, 2).toUpperCase()}
              </span>
            )}
            <span
              className={`w-2.5 h-2.5 rounded-full ring-2 ring-[#1B1A26] absolute -bottom-0.5 -right-0.5 ${
                isShiftActive ? "bg-[#10B981]" : "bg-[#6B7280]"
              }`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => setShowLogoutModal(true)}
            title="Keluar akun kasir"
            className="w-full py-2 rounded-xl flex flex-col items-center justify-center gap-1 text-[#A1A1B0] hover:text-[#FB7185] hover:bg-[#F43F5E]/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-[18px] h-[18px]" strokeWidth={1.9} />
            <span className="text-[11px] font-medium leading-none">Keluar</span>
          </button>
        </div>
      </aside>

      {/* ========================================================= */}
      {/* 2. AREA UTAMA: HEADER TETAP + SCROLL GRID INDEPENDEN      */}
      {/* ========================================================= */}
      <main
        data-lenis-prevent="true"
        className={`flex-1 min-w-0 h-full bg-[#17181F] print:hidden ${
          isCatalogView ? "flex flex-col overflow-hidden" : "overflow-y-auto px-5 lg:px-7 py-5 pos-scrollbar"
        }`}
      >
        {/* VIEW 1: KATALOG MENU KASIR */}
        {isCatalogView && (
          <>
            {/* Fixed Top Header & Category Tabs */}
            <div className="shrink-0 px-5 lg:px-7 pt-5 bg-[#17181F]">
              <header className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-xl font-bold text-[#F8F9FC] tracking-tight leading-tight">
                    Kasir Mie Elon Musk
                  </h1>
                  <PosLiveClock className="text-xs font-medium text-[#A1A1B0] mt-1" />
                </div>

                <div className="relative w-full xl:w-[272px] shrink-0">
                  <Search className="w-4 h-4 text-[#A1A1B0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari menu favorit..."
                    className="w-full h-10 bg-[#21212F] text-xs font-medium text-[#F8F9FC] placeholder-[#A1A1B0] pl-9 pr-9 rounded-xl border border-[#30313D] focus:border-[#FFD600]/80 focus:outline-none focus-visible:outline-none transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Hapus pencarian"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#A1A1B0] hover:text-[#F8F9FC] hover:bg-[#292A35] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </header>

              {/* Tab Kategori dengan Underline Transisi Smooth */}
              <nav
                aria-label="Kategori menu"
                className="mt-4 border-b border-[#30313D]"
              >
                <div
                  ref={categoryBarRef}
                  className="relative flex items-center gap-6 overflow-x-auto pos-scrollbar"
                >
                  {categories.map((cat) => {
                    const isSelected = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        ref={(el) => {
                          if (el) categoryBtnRefs.current[cat.id] = el;
                        }}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`pb-3 text-[13px] transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                          isSelected
                            ? "text-[#FFD600] font-semibold"
                            : "text-[#A1A1B0] font-medium hover:text-[#F8F9FC]"
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                  {underlineStyle.ready && (
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0 left-0 h-[2.5px] bg-[#FFD600] rounded-full pointer-events-none ${styles.categoryUnderline}`}
                      style={{
                        width: `${underlineStyle.width}px`,
                        transform: `translateX(${underlineStyle.left}px)`,
                      }}
                    />
                  )}
                </div>
              </nav>
            </div>

            {/* Independent Scrollable Menu Grid */}
            <div
              ref={catalogScrollRef}
              className="flex-1 min-h-0 overflow-y-auto px-5 lg:px-7 py-4 pos-scrollbar"
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-[#F8F9FC]">
                  {selectedCategory === "all"
                    ? "Pilih Menu Pesanan"
                    : categories.find((c) => c.id === selectedCategory)?.name || "Pilihan Menu"}
                </h2>
                <span className="text-xs text-[#A1A1B0] tabular-nums">
                  {filteredDishes.length} menu
                </span>
              </div>

              {menuLoading ? (
                <p role="status" className="p-12 text-center text-sm text-[#A1A1B0]">
                  Memuat katalog menu...
                </p>
              ) : menuError ? (
                <div
                  role="alert"
                  className="bg-[#21212F] rounded-2xl border border-[#F43F5E]/30 p-8 text-center text-sm text-rose-300"
                >
                  <p>{menuError}</p>
                  <button
                    type="button"
                    onClick={() => setMenuRetry((retry) => retry + 1)}
                    className="mt-3 font-semibold text-[#FFD600] underline cursor-pointer"
                  >
                    Coba lagi
                  </button>
                </div>
              ) : filteredDishes.length === 0 ? (
                <div className="bg-[#21212F] rounded-2xl border border-[#30313D] p-12 text-center text-[#A1A1B0] space-y-2">
                  <p className="text-xs font-medium">
                    {dishes.length === 0
                      ? "Belum ada menu untuk kanal POS."
                      : "Menu tidak ditemukan untuk kata kunci tersebut."}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedCategory("all");
                    }}
                    className="text-xs font-semibold text-[#FFD600] hover:underline cursor-pointer"
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3.5 pb-4 items-start">
                  {filteredDishes.map((dish) => {
                    const cartItem = cart.find((it) => it.menuItemId === dish.id);
                    const qtyInCart = cartItem ? cartItem.qty : 0;
                    const isSoldOut = dish.available === false;
                    const showStepper = !isSoldOut && qtyInCart > 0;
                    const finalImage = resolveDishImage(dish.name, dish.image);
                    const displayName = formatDisplayMenuName(dish.name);

                    return (
                      <div
                        key={dish.id}
                        role="button"
                        tabIndex={isSoldOut ? -1 : 0}
                        aria-disabled={isSoldOut}
                        aria-label={`${displayName}, Rp${dish.price.toLocaleString("id-ID")}${isSoldOut ? ", Habis" : ""}`}
                        onClick={() => {
                          if (!isSoldOut) handleAddToCart(dish);
                        }}
                        onKeyDown={(e) => {
                          if (isSoldOut) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleAddToCart(dish);
                          }
                        }}
                        className={`rounded-2xl p-2.5 border flex flex-col group relative ${styles.menuCard} ${
                          isSoldOut
                            ? "bg-[#21212F]/70 border-[#30313D]/60 opacity-65 cursor-not-allowed"
                            : qtyInCart > 0
                              ? `${styles.menuCardActive} bg-[#FFD600]/[0.04] border-[#FFD600]/80 cursor-pointer`
                              : `${styles.menuCardActive} bg-[#21212F] border-[#30313D] hover:border-[#4A4B5C] hover:bg-[#292A35]/60 cursor-pointer`
                        }`}
                      >
                        {/* Area Gambar Produk (~6% lebih besar, rasio utuh) */}
                        <div className="w-full h-[138px] rounded-xl bg-[#17181F]/75 p-1.5 mb-2 flex items-center justify-center relative overflow-hidden">
                          <Image
                            src={finalImage}
                            alt={displayName}
                            width={168}
                            height={168}
                            unoptimized
                            className={`w-full h-full object-contain ${styles.menuImage} ${
                              isSoldOut ? "grayscale opacity-50" : ""
                            }`}
                          />

                          {isSoldOut ? (
                            <span className="absolute top-2 right-2 bg-[#E11D48] text-white text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full">
                              Habis
                            </span>
                          ) : qtyInCart > 0 ? (
                            <span
                              key={`${dish.id}-${qtyInCart}`}
                              className={`absolute top-2 right-2 bg-[#FFD600] text-[#17181F] text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${styles.badgePop}`}
                            >
                              {qtyInCart}×
                            </span>
                          ) : null}
                        </div>

                        {/* Nama & Harga */}
                        <div className="flex flex-col justify-start text-center gap-1.5 px-0.5 pb-0.5">
                          <h3 className="text-[12.5px] font-semibold text-[#F8F9FC] line-clamp-2 min-h-[2.6em] leading-snug group-hover:text-[#FFD600] transition-colors">
                            {displayName}
                          </h3>
                          <p className="text-[13.5px] font-bold text-[#FFD600] tabular-nums">
                            Rp{dish.price.toLocaleString("id-ID")}
                          </p>
                        </div>

                        {/* Kontrol Tambah / Kurang hanya aktif ketika menu sudah dipilih */}
                        <div
                          aria-hidden={!showStepper}
                          className={`${styles.stepperAccordion} ${
                            showStepper ? styles.stepperAccordionOpen : ""
                          }`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className={styles.notesInner}>
                            <div className="pt-2 border-t border-[#30313D]/80 flex items-center justify-between gap-1.5">
                              <button
                                type="button"
                                tabIndex={showStepper ? 0 : -1}
                                disabled={!showStepper}
                                onClick={() => handleDecrementDish(dish)}
                                aria-label={`Kurangi ${displayName}`}
                                className="w-9 h-8 rounded-lg flex items-center justify-center border border-[#30313D] bg-[#17181F] text-[#F8F9FC] hover:border-[#FFD600]/60 hover:bg-[#292A35] transition-colors active:scale-95 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>

                              <span className="text-xs font-semibold tabular-nums select-none text-[#FFD600]">
                                {qtyInCart}
                              </span>

                              <button
                                type="button"
                                tabIndex={showStepper ? 0 : -1}
                                disabled={!showStepper}
                                onClick={() => handleAddToCart(dish)}
                                aria-label={`Tambah ${displayName}`}
                                className="w-9 h-8 rounded-lg flex items-center justify-center border border-[#FFD600]/60 bg-[#FFD600]/15 text-[#FFD600] hover:bg-[#FFD600] hover:text-[#17181F] transition-colors active:scale-95 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* VIEW 2: PESANAN MASUK & ANTREAN LIVE (LEBAR PENUH) */}
        {activeTab === "Pesanan Kasir" && (
          <div className="max-w-5xl mx-auto space-y-5">
            <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#30313D]">
              <div>
                <h1 className="text-xl font-bold text-[#F8F9FC] tracking-tight">
                  Pesanan Masuk &amp; Antrean
                </h1>
                <p className="text-xs text-[#A1A1B0] mt-0.5">
                  Sinkronisasi otomatis dari Dine-In, Takeaway, dan Kios
                </p>
              </div>

              <div
                className={`inline-flex items-center gap-2 text-xs font-medium bg-[#21212F] px-3.5 py-2 rounded-xl border whitespace-nowrap shrink-0 ${
                  syncError
                    ? "text-[#FB7185] border-[#F43F5E]/40"
                    : "text-[#F8F9FC] border-[#30313D]"
                }`}
                title={
                  syncError
                    ? syncError
                    : lastSyncTime
                      ? `Sinkronisasi otomatis tiap 3 detik · Terakhir: ${lastSyncTime}`
                      : "Menghubungkan ke server..."
                }
              >
                <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                  {syncError ? (
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#F43F5E]" />
                  ) : (
                    <>
                      <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#10B981] animate-pulse motion-reduce:animate-none" />
                    </>
                  )}
                </span>
                <span className="tabular-nums">
                  {syncError ? (
                    "Terputus"
                  ) : lastSyncTime ? (
                    <>
                      Live: <PosLiveClock mode="time" />
                    </>
                  ) : (
                    "Menghubungkan..."
                  )}
                </span>
              </div>
            </header>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: "all", label: `Semua (${liveOrders.length})` },
                  { id: "active", label: `Sedang Proses (${activeCustomerOrdersCount})` },
                  { id: "unpaid", label: `Tunai Belum Bayar (${unpaidCount})` },
                  {
                    id: "Dine-In",
                    label: `Dine-In (${liveOrders.filter(isDineInOrder).length})`,
                  },
                  {
                    id: "Takeaway",
                    label: `Takeaway (${liveOrders.filter(isTakeawayOrder).length})`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setOrderFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      orderFilter === f.id
                        ? "bg-[#FFD600] text-[#17181F]"
                        : "bg-[#21212F] text-[#A1A1B0] border border-[#30313D] hover:bg-[#292A35] hover:text-[#F8F9FC]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-[#A1A1B0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Cari tiket / nama / meja..."
                    className="w-full h-9 bg-[#21212F] text-xs text-[#F8F9FC] placeholder-[#A1A1B0] pl-8 pr-7 rounded-xl border border-[#30313D] focus:border-[#FFD600]/80 focus:outline-none focus-visible:outline-none"
                  />
                  {orderSearch && (
                    <button
                      type="button"
                      onClick={() => setOrderSearch("")}
                      aria-label="Hapus pencarian pesanan"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#A1A1B0] hover:text-[#F8F9FC] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <select
                  aria-label="Rentang tanggal pesanan"
                  value={orderDateScope}
                  onChange={(e) => {
                    const next = e.target.value;
                    setOrderDateScope(next);
                    if (next === "custom" && !customOrderDate) {
                      setCustomOrderDate(getJakartaTodayYmd());
                    }
                  }}
                  className="h-9 pl-3 pr-7 rounded-xl bg-[#21212F] border border-[#30313D] text-xs font-medium text-[#F8F9FC] focus:border-[#FFD600]/80 focus:outline-none focus-visible:outline-none cursor-pointer"
                >
                  <option value="today">Hari Ini</option>
                  <option value="all">Semua Tanggal</option>
                  <option value="custom">Pilih Tanggal</option>
                </select>

                {orderDateScope === "custom" && (
                  <input
                    type="date"
                    aria-label="Tanggal pesanan"
                    value={customOrderDate}
                    onChange={(e) => setCustomOrderDate(e.target.value)}
                    className="h-9 px-2.5 rounded-xl bg-[#21212F] border border-[#30313D] text-xs text-[#F8F9FC] focus:border-[#FFD600]/80 focus:outline-none focus-visible:outline-none"
                  />
                )}
              </div>
            </div>

            <div className="space-y-3 pb-8">
              {filteredLiveOrders.length === 0 ? (
                <div className="bg-[#21212F] rounded-2xl border border-[#30313D] p-12 text-center text-[#A1A1B0] space-y-2">
                  <UtensilsCrossed className="w-8 h-8 mx-auto text-[#A1A1B0]/70" />
                  <p className="text-xs font-medium">Tidak ada pesanan pada filter ini.</p>
                </div>
              ) : (
                filteredLiveOrders.map((order) => {
                  const isCooking = order.status === "COOKING";
                  const isReady = order.status === "READY";
                  const isCancelled = order.status === "CANCELLED";
                  const payMethod = String(order.paymentMethod || "QRIS").toUpperCase();
                  const payStatus = String(order.paymentStatus || "PENDING").toUpperCase();
                  const isPaid = payStatus === "PAID";
                  const isCashOrder = isCashPaymentMethod(payMethod);
                  const needsCashConfirmation = isCashOrder && !isPaid && !isCancelled;
                  const methodLabel = isCashOrder ? "Tunai" : payMethod;
                  const isUpdatingThis = updatingOrderId === order.id;

                  return (
                    <div
                      key={order.id}
                      className="bg-[#21212F] rounded-2xl p-4 border border-[#30313D] hover:border-[#4A4B5C] space-y-3 transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#30313D]">
                        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                          <span className="text-sm font-bold text-[#F8F9FC] whitespace-nowrap tabular-nums">
                            #{order.ticketNumber}
                          </span>
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap bg-[#292A35] text-[#F8F9FC]">
                            {order.source}
                          </span>
                          <span className="text-xs font-medium text-[#A1A1B0] truncate max-w-[260px]">
                            {order.customerName ||
                              (order.tableNumber ? `Meja ${order.tableNumber}` : "Pelanggan")}
                          </span>
                          <span className="text-[11px] text-[#A1A1B0]/80 tabular-nums whitespace-nowrap">
                            · {formatOrderDateTime(order.createdAt)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap border ${
                              isCancelled
                                ? "bg-[#F43F5E]/10 text-[#FB7185] border-[#F43F5E]/30"
                                : isPaid
                                  ? "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30"
                                  : "bg-[#FFD600]/10 text-[#FFD600] border-[#FFD600]/30"
                            }`}
                          >
                            {isPaid
                              ? `${methodLabel} · Lunas`
                              : `${methodLabel} · Belum Dibayar`}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap border ${
                              isCooking
                                ? "bg-sky-500/15 text-sky-300 border-sky-500/30"
                                : isReady
                                  ? "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30"
                                  : isCancelled
                                    ? "bg-[#F43F5E]/15 text-[#FB7185] border-[#F43F5E]/30"
                                    : "bg-[#292A35] text-[#A1A1B0] border-[#30313D]"
                            }`}
                          >
                            {isCooking
                              ? "Sedang Dimasak"
                              : isReady
                                ? "Siap Saji"
                                : isCancelled
                                  ? "Dibatalkan"
                                  : "Selesai"}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 text-xs">
                        {(order.items || []).map((it, idx) => (
                          <div
                            key={idx}
                            className="bg-[#17181F] px-3 py-1.5 rounded-lg border border-[#30313D] text-[#F8F9FC]"
                          >
                            <span className="text-[#FFD600] font-bold tabular-nums mr-1.5">
                              {it.qty || 1}×
                            </span>
                            <span>{stripLeadingQty(it.name)}</span>
                            {it.notes && (
                              <span className="block text-[10.5px] text-[#FFD600]/85 italic mt-0.5">
                                Catatan: {it.notes}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>

                      {isMeaningfulOrderNote(order.notes) && (
                        <p className="text-[11px] text-[#A1A1B0] italic">
                          Catatan pesanan: {order.notes}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between pt-3 border-t border-[#30313D] gap-2">
                        <span className="text-sm font-bold text-[#FFD600] tabular-nums whitespace-nowrap">
                          Rp{(order.totalAmount || 0).toLocaleString("id-ID")}
                        </span>

                        <div className="flex flex-wrap items-center gap-2 justify-end">
                          {(isCooking || isReady) && (
                            <button
                              type="button"
                              disabled={isUpdatingThis || confirmingPaymentId === order.id}
                              onClick={() => setOrderToCancel(order)}
                              className="px-3 py-1.5 rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/10 hover:bg-[#F43F5E]/20 disabled:opacity-60 text-[#FB7185] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Batal
                            </button>
                          )}
                          {needsCashConfirmation ? (
                            <button
                              type="button"
                              disabled={confirmingPaymentId === order.id}
                              onClick={() => handleConfirmPayment(order.id)}
                              className="px-3.5 py-1.5 bg-[#FFD600] hover:bg-[#E6C000] disabled:opacity-60 text-[#17181F] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {confirmingPaymentId === order.id
                                ? "Memproses..."
                                : "Konfirmasi Tunai"}
                            </button>
                          ) : (
                            <>
                              {isCooking && (
                                <button
                                  type="button"
                                  disabled={isUpdatingThis}
                                  onClick={() => handleUpdateOrderStatus(order.id, "READY")}
                                  className="px-3.5 py-1.5 bg-[#10B981] hover:bg-[#34D399] disabled:opacity-60 text-[#17181F] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  {isUpdatingThis ? "Memproses..." : "Tandai Siap"}
                                </button>
                              )}
                              {isReady && (
                                <button
                                  type="button"
                                  disabled={isUpdatingThis}
                                  onClick={() => handleUpdateOrderStatus(order.id, "COMPLETED")}
                                  className="px-3.5 py-1.5 bg-[#FFD600] hover:bg-[#E6C000] disabled:opacity-60 text-[#17181F] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  {isUpdatingThis ? "Memproses..." : "Tandai Selesai"}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* VIEW 3: RIWAYAT TRANSAKSI & STRUK */}
        {activeTab === "Riwayat Struk" && (
          <div className="max-w-5xl mx-auto space-y-5">
            <header className="pb-4 border-b border-[#30313D]">
              <h1 className="text-xl font-bold text-[#F8F9FC] tracking-tight">
                Riwayat Transaksi &amp; Struk
              </h1>
              <p className="text-xs text-[#A1A1B0] mt-0.5">
                Cari transaksi, konfirmasi pembayaran tunai, atau simpan/cetak ulang struk
              </p>
            </header>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="relative flex-1 lg:max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#A1A1B0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Cari tiket / nama / meja..."
                  className="w-full h-9 bg-[#21212F] text-xs text-[#F8F9FC] placeholder-[#A1A1B0] pl-8 pr-7 rounded-xl border border-[#30313D] focus:border-[#FFD600]/80 focus:outline-none focus-visible:outline-none"
                />
                {historySearch && (
                  <button
                    type="button"
                    onClick={() => setHistorySearch("")}
                    aria-label="Hapus pencarian riwayat"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#A1A1B0] hover:text-[#F8F9FC] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter metode pembayaran riwayat"
                  value={historyMethodFilter}
                  onChange={(e) => setHistoryMethodFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-[#21212F] border border-[#30313D] text-xs font-medium text-[#F8F9FC] focus:border-[#FFD600]/80 focus:outline-none focus-visible:outline-none cursor-pointer"
                >
                  <option value="all">Semua Metode</option>
                  <option value="CASH">Tunai</option>
                  <option value="QRIS">QRIS</option>
                </select>

                <select
                  aria-label="Filter status riwayat"
                  value={historyStatusFilter}
                  onChange={(e) => setHistoryStatusFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-[#21212F] border border-[#30313D] text-xs font-medium text-[#F8F9FC] focus:border-[#FFD600]/80 focus:outline-none focus-visible:outline-none cursor-pointer"
                >
                  <option value="all">Semua Status</option>
                  <option value="paid">Lunas</option>
                  <option value="unpaid_cash">Tunai Belum Bayar</option>
                  <option value="cancelled">Dibatalkan</option>
                </select>

                <select
                  aria-label="Rentang tanggal riwayat"
                  value={orderDateScope}
                  onChange={(e) => {
                    const next = e.target.value;
                    setOrderDateScope(next);
                    if (next === "custom" && !customOrderDate) {
                      setCustomOrderDate(getJakartaTodayYmd());
                    }
                  }}
                  className="h-9 px-3 rounded-xl bg-[#21212F] border border-[#30313D] text-xs font-medium text-[#F8F9FC] focus:border-[#FFD600]/80 focus:outline-none focus-visible:outline-none cursor-pointer"
                >
                  <option value="today">Hari Ini</option>
                  <option value="all">Semua Tanggal</option>
                  <option value="custom">Pilih Tanggal</option>
                </select>

                {orderDateScope === "custom" && (
                  <input
                    type="date"
                    aria-label="Tanggal riwayat"
                    value={customOrderDate}
                    onChange={(e) => setCustomOrderDate(e.target.value)}
                    className="h-9 px-2.5 rounded-xl bg-[#21212F] border border-[#30313D] text-xs text-[#F8F9FC] focus:border-[#FFD600]/80 focus:outline-none focus-visible:outline-none"
                  />
                )}
              </div>
            </div>

            <div className="space-y-2.5 pb-8">
              {filteredHistoryOrders.length === 0 ? (
                <div className="bg-[#21212F] rounded-2xl border border-[#30313D] p-12 text-center text-[#A1A1B0] text-xs">
                  Tidak ada transaksi yang cocok dengan filter ini.
                </div>
              ) : (
                filteredHistoryOrders.map((order, idx) => {
                  const payMethod = String(order.paymentMethod || "QRIS").toUpperCase();
                  const payStatus = String(order.paymentStatus || "PENDING").toUpperCase();
                  const isPaid = payStatus === "PAID";
                  const isCancelled = order.status === "CANCELLED";
                  const isCashOrder = isCashPaymentMethod(payMethod);
                  const methodLabel = isCashOrder ? "Tunai" : payMethod;

                  return (
                    <div
                      key={order.id || idx}
                      className="bg-[#21212F] rounded-2xl px-4 py-3.5 border border-[#30313D] hover:border-[#4A4B5C] flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#F8F9FC] whitespace-nowrap tabular-nums">
                            #{order.ticketNumber}
                          </span>
                          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#292A35] text-[#F8F9FC] whitespace-nowrap">
                            {order.source}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border whitespace-nowrap ${
                              isCancelled
                                ? "bg-[#F43F5E]/15 text-[#FB7185] border-[#F43F5E]/30"
                                : isPaid
                                  ? "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30"
                                  : "bg-[#FFD600]/10 text-[#FFD600] border-[#FFD600]/30"
                            }`}
                          >
                            {isCancelled
                              ? "Dibatalkan"
                              : isPaid
                                ? `${methodLabel} · Lunas`
                                : `${methodLabel} · Belum Dibayar`}
                          </span>
                        </div>
                        <p className="text-xs text-[#A1A1B0] truncate tabular-nums">
                          {order.customerName ||
                            (order.tableNumber ? `Meja ${order.tableNumber}` : "Pelanggan")}{" "}
                          · {order.items?.length || 0} item · {formatOrderDateTime(order.createdAt)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0 justify-end">
                        <span className="text-sm font-bold text-[#FFD600] tabular-nums whitespace-nowrap min-w-[92px] text-right">
                          Rp{(order.totalAmount || 0).toLocaleString("id-ID")}
                        </span>
                        {isCashOrder && !isPaid && !isCancelled && (
                          <button
                            type="button"
                            disabled={confirmingPaymentId === order.id}
                            onClick={() => handleConfirmPayment(order.id)}
                            className="px-3.5 py-2 rounded-xl bg-[#FFD600] hover:bg-[#E6C000] disabled:opacity-60 text-xs font-semibold text-[#17181F] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            {confirmingPaymentId === order.id
                              ? "Memproses..."
                              : "Konfirmasi Tunai"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openReceiptForOrder(order)}
                          className="px-3.5 py-2 rounded-xl border border-[#30313D] bg-[#17181F] hover:bg-[#292A35] text-xs font-semibold text-[#F8F9FC] flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#FFD600]" />
                          <span>Struk</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* VIEW 4: OMSET & TAGIHAN HARI INI */}
        {activeTab === "Tagihan Kasir" && (
          <div className="max-w-5xl mx-auto space-y-5">
            <header className="pb-4 border-b border-[#30313D]">
              <h1 className="text-xl font-bold text-[#F8F9FC] tracking-tight">
                Ringkasan Omset Kasir
              </h1>
              <p className="text-xs text-[#A1A1B0] mt-0.5 tabular-nums">
                Rekapitulasi transaksi lunas &amp; antrean tunai hari ini ({getJakartaTodayYmd()} · Asia/Jakarta)
              </p>
            </header>

            {(() => {
              const todayYmd = getJakartaTodayYmd();
              const scopedToday = todayOrders.filter(
                (o) => toJakartaYmd(o.createdAt) === todayYmd
              );
              const settledOrders = scopedToday.filter(
                (o) =>
                  String(o.paymentStatus || "").toUpperCase() === "PAID" &&
                  o.status !== "CANCELLED"
              );
              const pendingCashCount = scopedToday.filter(
                (o) =>
                  isCashPaymentMethod(o.paymentMethod) &&
                  String(o.paymentStatus || "").toUpperCase() !== "PAID" &&
                  o.status !== "CANCELLED"
              ).length;
              const cancelledTodayCount = scopedToday.filter(
                (o) => o.status === "CANCELLED"
              ).length;
              const totalRevenue = settledOrders.reduce(
                (acc, it) => acc + (it.totalAmount || 0),
                0
              );
              const cashRevenue = settledOrders
                .filter((o) => isCashPaymentMethod(o.paymentMethod))
                .reduce((acc, it) => acc + (it.totalAmount || 0), 0);
              const digitalRevenue = totalRevenue - cashRevenue;

              return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-[#21212F] rounded-2xl p-5 border border-[#30313D]">
                    <span className="text-[11px] font-semibold text-[#A1A1B0] uppercase tracking-wider block">
                      Total Omset Lunas Hari Ini
                    </span>
                    <h3 className="text-2xl font-bold text-[#F8F9FC] mt-2 tabular-nums">
                      Rp{totalRevenue.toLocaleString("id-ID")}
                    </h3>
                    <p className="text-xs text-[#A1A1B0] mt-1.5">
                      {settledOrders.length} transaksi lunas
                      {pendingCashCount > 0
                        ? ` · ${pendingCashCount} tunai menunggu`
                        : ""}
                      {cancelledTodayCount > 0
                        ? ` · ${cancelledTodayCount} batal`
                        : ""}
                    </p>
                  </div>

                  <div className="bg-[#21212F] rounded-2xl p-5 border border-[#30313D]">
                    <span className="text-[11px] font-semibold text-[#A1A1B0] uppercase tracking-wider block">
                      Tunai (Cash) Hari Ini
                    </span>
                    <h3 className="text-2xl font-bold text-[#10B981] mt-2 tabular-nums">
                      Rp{cashRevenue.toLocaleString("id-ID")}
                    </h3>
                    <p className="text-xs text-[#A1A1B0] mt-1.5">
                      Uang fisik terkonfirmasi lunas
                    </p>
                  </div>

                  <div className="bg-[#21212F] rounded-2xl p-5 border border-[#30313D]">
                    <span className="text-[11px] font-semibold text-[#A1A1B0] uppercase tracking-wider block">
                      QRIS &amp; Digital Hari Ini
                    </span>
                    <h3 className="text-2xl font-bold text-[#FFD600] mt-2 tabular-nums">
                      Rp{digitalRevenue.toLocaleString("id-ID")}
                    </h3>
                    <p className="text-xs text-[#A1A1B0] mt-1.5">
                      Terverifikasi otomatis tanpa antre kasir
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* VIEW 5: PENGATURAN SHIFT (SATU SHIFT HARIAN) */}
        {activeTab === "Pengaturan Shift" && (
          <div className="max-w-3xl mx-auto space-y-5">
            <header className="pb-4 border-b border-[#30313D]">
              <h1 className="text-xl font-bold text-[#F8F9FC] tracking-tight">
                Pengaturan Shift Kasir
              </h1>
              <p className="text-xs text-[#A1A1B0] mt-0.5">
                Informasi petugas bertugas, modal kas awal, dan status shift hari ini
              </p>
            </header>

            <div className="bg-[#21212F] rounded-2xl p-6 border border-[#30313D] space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="bg-[#17181F] rounded-xl p-3.5 border border-[#30313D] space-y-1">
                  <span className="text-[#A1A1B0] font-medium block">Petugas Kasir</span>
                  <p className="text-sm font-semibold text-[#F8F9FC]">
                    {activeShift?.cashierName || cashierUser.name}
                  </p>
                  {cashierUser.identifier && (
                    <p className="text-[11px] text-[#A1A1B0]">{cashierUser.identifier}</p>
                  )}
                </div>
                <div className="bg-[#17181F] rounded-xl p-3.5 border border-[#30313D] space-y-1">
                  <span className="text-[#A1A1B0] font-medium block">Outlet</span>
                  <p className="text-sm font-semibold text-[#F8F9FC]">
                    Mie Elon Musk — Cikarang
                  </p>
                </div>
                <div className="bg-[#17181F] rounded-xl p-3.5 border border-[#30313D] space-y-1">
                  <span className="text-[#A1A1B0] font-medium block">Status Shift</span>
                  <p
                    className={`text-sm font-semibold inline-flex items-center gap-2 ${
                      isShiftActive ? "text-[#10B981]" : "text-[#A1A1B0]"
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isShiftActive ? "bg-[#10B981]" : "bg-[#6B7280]"
                      }`}
                    />
                    {isShiftActive ? "Shift Aktif" : "Shift Ditutup"}
                  </p>
                </div>
                <div className="bg-[#17181F] rounded-xl p-3.5 border border-[#30313D] space-y-1">
                  <span className="text-[#A1A1B0] font-medium block">Modal Kas Awal</span>
                  <p className="text-sm font-semibold text-[#F8F9FC] tabular-nums">
                    Rp500.000
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#30313D] flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShiftError("");
                    setShowShiftModal(true);
                  }}
                  className="px-4 py-2.5 bg-[#FFD600] hover:bg-[#E6C000] text-[#17181F] rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  Tutup Shift &amp; Laporan
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ========================================================= */}
      {/* 3. PANEL PESANAN KANAN (SCROLL ITEM + SUMMARY PINNED)     */}
      {/* ========================================================= */}
      {isCatalogView && (
        <aside
          data-lenis-prevent="true"
          className="w-[356px] lg:w-[376px] xl:w-[400px] 2xl:w-[420px] shrink-0 bg-[#1B1A26] border-l border-[#30313D] h-full flex flex-col overflow-hidden text-[#F8F9FC] print:hidden"
        >
          {/* Header Panel Pesanan (Tetap terlihat) */}
          <div className="shrink-0 px-4 pt-4 pb-3 space-y-3 border-b border-[#30313D]">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-[#F8F9FC] tracking-tight leading-none">
                  Pesanan
                  {totalCartQty > 0 && (
                    <span className="ml-2 text-xs font-semibold text-[#FFD600] tabular-nums">
                      ({totalCartQty})
                    </span>
                  )}
                </h2>
                <p className="text-xs text-[#A1A1B0] mt-1 truncate">
                  {orderType === "Dine-In"
                    ? tableNumber
                      ? `Meja ${tableNumber}`
                      : "Pilih meja tamu"
                    : "Bawa Pulang"}
                </p>
              </div>

              <div className="flex gap-1.5 shrink-0">
                {["Dine-In", "Takeaway"].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setOrderType(t)}
                    className={`text-[11px] font-semibold px-3 py-1.5 rounded-lg border transition-colors whitespace-nowrap active:scale-95 cursor-pointer ${
                      orderType === t
                        ? "bg-[#FFD600] text-[#17181F] border-[#FFD600]"
                        : "bg-[#21212F] text-[#A1A1B0] border-[#30313D] hover:bg-[#292A35] hover:text-[#F8F9FC]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {orderType === "Dine-In" ? (
              <button
                type="button"
                onClick={() => setShowTablePicker(true)}
                className="w-full text-left bg-[#21212F] rounded-xl px-3.5 py-2.5 border border-[#30313D] flex items-center justify-between cursor-pointer hover:border-[#FFD600]/60 transition-colors"
              >
                <div>
                  <span className="text-[10.5px] font-medium text-[#A1A1B0] block">
                    Nomor Meja Tamu
                  </span>
                  <span className="text-xs font-semibold text-[#F8F9FC]">
                    {tableNumber ? `Meja ${tableNumber}` : "Pilih meja"}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[#A1A1B0]" />
              </button>
            ) : (
              <label
                className={`block bg-[#21212F] rounded-xl px-3.5 py-2 border transition-colors ${
                  !customerName.trim()
                    ? "border-[#FFD600]/60"
                    : "border-[#30313D] focus-within:border-[#FFD600]"
                }`}
              >
                <span className="text-[10.5px] font-medium text-[#A1A1B0] block mb-0.5">
                  Nama Pelanggan <span className="text-[#FFD600]">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Masukkan nama pelanggan"
                  className="w-full text-xs font-medium text-[#F8F9FC] bg-transparent placeholder-[#A1A1B0]/65 focus:outline-none focus-visible:outline-none"
                />
              </label>
            )}

            <div className="flex items-center justify-between text-[11px] font-semibold text-[#A1A1B0] uppercase tracking-wider px-0.5">
              <span>Item Pesanan</span>
              {cart.length > 0 ? (
                <button
                  type="button"
                  onClick={handleClearCart}
                  className="normal-case tracking-normal text-[11px] font-medium text-[#A1A1B0] hover:text-[#FB7185] transition-colors cursor-pointer"
                >
                  Kosongkan
                </button>
              ) : (
                <span>Harga</span>
              )}
            </div>
          </div>

          {/* Daftar Item Pesanan (Scroll independen) */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 pos-scrollbar">
            {cart.length === 0 ? (
              <div className="h-full min-h-[140px] flex flex-col items-center justify-center text-center py-6 px-4">
                <div className="w-11 h-11 rounded-2xl bg-[#21212F] border border-[#30313D] flex items-center justify-center mb-3 text-[#A1A1B0]">
                  <UtensilsCrossed className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <p className="text-xs font-semibold text-[#F8F9FC]">
                  Keranjang kasir masih kosong
                </p>
                <p className="text-[11px] text-[#A1A1B0] mt-1 max-w-[220px] leading-relaxed">
                  Klik menu di katalog atau gunakan tombol + untuk menambahkan pesanan
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#30313D]">
                {cart.map((item) => (
                  <PosOrderItemRow
                    key={item.id}
                    item={item}
                    isNoteOpen={openNoteIds.has(item.id)}
                    onToggleNote={handleToggleNote}
                    onUpdateQty={handleUpdateQty}
                    onUpdateNote={handleUpdateNote}
                    onRemove={handleRemoveFromCart}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Ringkasan & Pembayaran (Selalu terlihat di bawah; fallback scroll pada layar sangat pendek) */}
          <div className="shrink-0 max-h-[58%] overflow-y-auto pos-scrollbar border-t border-[#30313D] px-4 py-3.5 bg-[#1B1A26] space-y-3">
            {/* Ringkasan Nominal */}
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#A1A1B0]">
                <span>Subtotal</span>
                <span className="font-medium text-[#F8F9FC] tabular-nums">
                  Rp{subtotal.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="flex justify-between text-[#A1A1B0]">
                <span>Pajak Resto (10%)</span>
                <span className="font-medium text-[#F8F9FC] tabular-nums">
                  Rp{tax.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="border-t border-[#30313D] pt-2 mt-1 flex justify-between items-baseline">
                <span className="text-xs font-semibold text-[#F8F9FC]">Total Tagihan</span>
                <span className="text-[24px] leading-none font-bold text-[#FFD600] tabular-nums tracking-tight">
                  Rp{grandTotal.toLocaleString("id-ID")}
                </span>
              </div>
            </div>

            {/* Metode Pembayaran (ikon sederhana existing) */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("CASH")}
                className={`h-10 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors active:scale-[0.98] cursor-pointer ${
                  paymentMethod === "CASH"
                    ? "bg-[#FFD600] text-[#17181F] border-[#FFD600]"
                    : "bg-[#21212F] text-[#A1A1B0] border-[#30313D] hover:bg-[#292A35] hover:text-[#F8F9FC]"
                }`}
              >
                <Banknote className="w-4 h-4" />
                <span>Tunai</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("QRIS")}
                className={`h-10 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors active:scale-[0.98] cursor-pointer ${
                  paymentMethod === "QRIS"
                    ? "bg-[#FFD600] text-[#17181F] border-[#FFD600]"
                    : "bg-[#21212F] text-[#A1A1B0] border-[#30313D] hover:bg-[#292A35] hover:text-[#F8F9FC]"
                }`}
              >
                <QrCode className="w-4 h-4" />
                <span>QRIS Outlet</span>
              </button>
            </div>

            {/* Input Uang Tunai & Nominal Cepat */}
            {paymentMethod === "CASH" && (
              <div className="space-y-2">
                <label className="flex items-center justify-between gap-2 h-10 bg-[#17181F] rounded-xl px-3 border border-[#30313D] focus-within:border-[#FFD600]/80 transition-colors">
                  <span className="text-[11px] font-medium text-[#A1A1B0] shrink-0">
                    Uang Tunai (Rp)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cashTendered > 0 ? cashTendered.toLocaleString("id-ID") : ""}
                    onKeyDown={(e) => {
                      if (e.key === "." || e.key === "," || e.key === "-" || e.key === "e" || e.key === "E") {
                        e.preventDefault();
                      }
                    }}
                    onPaste={(e) => {
                      e.preventDefault();
                      const pasted = e.clipboardData?.getData("text") || "";
                      const withoutDecimal = pasted.trim().replace(/[.,]\d{1,2}$/, "");
                      const digits = withoutDecimal.replace(/[^\d]/g, "");
                      setCashTendered(digits ? Math.min(100000000, parseInt(digits, 10)) : 0);
                    }}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^\d]/g, "");
                      setCashTendered(digits ? Math.min(100000000, parseInt(digits, 10)) : 0);
                    }}
                    placeholder="0"
                    className="w-full text-right text-sm font-bold text-[#F8F9FC] bg-transparent placeholder-[#7A7C8E] focus:outline-none focus-visible:outline-none tabular-nums"
                  />
                </label>

                {quickCashAmounts.length > 0 && (
                  <div className="grid grid-cols-4 gap-1.5">
                    {quickCashAmounts.map((amt, idx) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setCashTendered(amt)}
                        className={`h-8 rounded-lg text-[11px] font-semibold border transition-colors active:scale-95 cursor-pointer tabular-nums ${
                          cashTendered === amt
                            ? "bg-[#FFD600]/15 text-[#FFD600] border-[#FFD600]/70"
                            : "bg-[#21212F] text-[#A1A1B0] border-[#30313D] hover:bg-[#292A35] hover:text-[#F8F9FC]"
                        }`}
                      >
                        {formatQuickCashLabel(amt, grandTotal, idx)}
                      </button>
                    ))}
                  </div>
                )}

                {isCashInsufficient ? (
                  <p className="text-[11px] font-medium text-[#FB7185] px-0.5 tabular-nums">
                    Tunai kurang Rp{(grandTotal - cashTendered).toLocaleString("id-ID")}
                  </p>
                ) : (
                  <div className="flex justify-between items-center text-xs px-0.5">
                    <span className="text-[#A1A1B0] font-medium">Kembalian</span>
                    <span className="text-sm font-bold text-[#10B981] tabular-nums">
                      Rp{changeDue.toLocaleString("id-ID")}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Tombol Proses Pembayaran */}
            <button
              type="button"
              onClick={handleCashierCheckout}
              disabled={cart.length === 0 || isSubmittingOrder || isCashInsufficient}
              className={`w-full h-12 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors active:scale-[0.99] ${
                cart.length > 0 && !isCashInsufficient
                  ? "bg-[#FFD600] hover:bg-[#E6C000] text-[#17181F] cursor-pointer"
                  : "bg-[#21212F] text-[#7A7C8E] cursor-not-allowed border border-[#30313D]"
              }`}
            >
              <Printer className="w-4 h-4" />
              <span>{isSubmittingOrder ? "Memproses..." : "Bayar & Cetak Struk"}</span>
            </button>
          </div>
        </aside>
      )}

      {/* ========================================================= */}
      {/* 4. MODAL STRUK DIGITAL (SIMPAN PDF + CETAK SELALU TAMPIL) */}
      {/* ========================================================= */}
      {printedReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-transparent print:p-0 print:block print:overflow-visible"
          onClick={() => setPrintedReceipt(null)}
        >
          <div
            className="w-full max-w-[390px] rounded-2xl bg-[#21212F] p-4 border border-[#30313D] space-y-3 my-auto print:border-none print:bg-transparent print:p-0 print:max-w-none print:space-y-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-[#F8F9FC] px-1 print:hidden">
              <span className="text-xs font-semibold text-[#F8F9FC]">
                Nota Pembelian · #{printedReceipt.ticketNumber}
              </span>
              <button
                type="button"
                onClick={() => setPrintedReceipt(null)}
                className="text-[#A1A1B0] hover:text-[#F8F9FC] cursor-pointer"
                aria-label="Tutup nota"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <DigitalReceipt
              order={printedReceipt}
              showPrintButton
              receiptContainerClassName="max-h-[58vh] overflow-y-auto pr-0.5 pos-scrollbar print:max-h-none print:overflow-visible print:pr-0"
              actionsContainerClassName="items-stretch"
              actionButtonClassName="rounded-xl border border-[#30313D] bg-[#17181F] hover:bg-[#292A35] px-3 py-2.5 text-xs font-semibold text-[#F8F9FC] transition-colors cursor-pointer disabled:opacity-60"
            />

            <button
              type="button"
              onClick={() => setPrintedReceipt(null)}
              className="w-full py-2.5 rounded-xl bg-[#FFD600] hover:bg-[#E6C000] text-[#17181F] text-xs font-bold transition-colors cursor-pointer print:hidden"
            >
              {receiptSource === "history" ? "Tutup" : "Transaksi Baru"}
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 5. MODAL PILIH NOMOR MEJA                                 */}
      {/* ========================================================= */}
      {showTablePicker && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowTablePicker(false)}
        >
          <div
            className="bg-[#21212F] text-[#F8F9FC] rounded-2xl w-full max-w-[540px] max-h-[82vh] flex flex-col border border-[#30313D] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#30313D]">
              <div>
                <h3 className="text-sm font-bold text-[#F8F9FC]">Pilih Nomor Meja Tamu</h3>
                <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[10.5px] text-[#A1A1B0]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
                    Tersedia
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FFD600]" />
                    Terisi (tambah pesanan)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#6B7280]" />
                    Pembersihan
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTablePicker(false)}
                aria-label="Tutup pemilih meja"
                className="p-1.5 rounded-lg text-[#A1A1B0] hover:bg-[#292A35] hover:text-[#F8F9FC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto pos-scrollbar space-y-3">
              {tableError && (
                <p role="alert" className="text-xs text-rose-300 bg-[#F43F5E]/10 border border-[#F43F5E]/30 rounded-xl p-3">
                  {tableError}
                </p>
              )}
              {!tableError && liveTables.length === 0 && (
                <p role="status" className="text-xs text-[#A1A1B0] text-center py-6">
                  {isSyncing ? "Memuat meja..." : "Belum ada meja aktif."}
                </p>
              )}
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                {liveTables.map((dbTable) => {
                  const tbl = dbTable.number;
                  const isCurrent = tableNumber === tbl;
                  const status = dbTable.status;
                  const isAvailable = status === "available";
                  const isOccupied = status === "occupied";
                  const isCleaning = status === "cleaning";
                  const statusLabel = isOccupied
                    ? "Terisi"
                    : isCleaning
                      ? "Bersih"
                      : "Kosong";

                  return (
                    <div key={tbl} className="flex flex-col gap-1">
                      <button
                        type="button"
                        disabled={status === "cleaning"}
                        onClick={() => {
                          setTableNumber(tbl);
                          setShowTablePicker(false);
                          showToast(
                            isOccupied
                              ? `Meja ${tbl} sedang terisi · mode tambah pesanan`
                              : `Nomor meja diatur ke Meja ${tbl}`
                          );
                        }}
                        className={`w-full py-2.5 px-2 rounded-xl border text-center transition-colors tabular-nums ${
                          isCurrent
                            ? "bg-[#FFD600] text-[#17181F] border-[#FFD600] cursor-pointer font-bold"
                            : isAvailable
                              ? "bg-[#10B981]/10 text-[#10B981] border-[#10B981]/35 hover:border-[#FFD600] cursor-pointer"
                              : isOccupied
                                ? "bg-[#FFD600]/10 text-[#FFD600] border-[#FFD600]/35 hover:border-[#FFD600] cursor-pointer"
                                : "bg-[#17181F] text-[#7A7C8E] border-[#30313D] cursor-not-allowed"
                        }`}
                      >
                        <span className="text-[9.5px] block opacity-85 font-medium">
                          {statusLabel}
                        </span>
                        <span className="text-sm font-bold block">{tbl}</span>
                      </button>
                      {isCleaning && (
                        <button
                          type="button"
                          onClick={() => setCleaningTableToFree(dbTable)}
                          className="w-full py-1 rounded-lg text-[9.5px] font-semibold bg-[#292A35] hover:bg-[#10B981]/20 hover:text-[#10B981] text-[#A1A1B0] border border-[#30313D] transition-colors cursor-pointer"
                          title={`Tandai Meja ${tbl} selesai dibersihkan`}
                        >
                          Kosongkan
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 6. MODAL LAPORAN & STATUS SHIFT (SATU SHIFT HARIAN)       */}
      {/* ========================================================= */}
      <PosShiftModal
        open={showShiftModal}
        activeShift={activeShift}
        todayStats={(() => {
          const todayYmd = getJakartaTodayYmd();
          const scopedToday = todayOrders.filter(
            (o) => toJakartaYmd(o.createdAt) === todayYmd
          );
          const paidToday = scopedToday.filter(
            (o) =>
              String(o.paymentStatus || "").toUpperCase() === "PAID" &&
              o.status !== "CANCELLED"
          );
          const cashPaid = paidToday.filter((o) => isCashPaymentMethod(o.paymentMethod));
          const qrisPaid = paidToday.filter((o) => !isCashPaymentMethod(o.paymentMethod));
          const cashSales = cashPaid.reduce((acc, it) => acc + (it.totalAmount || 0), 0);
          const qrisSales = qrisPaid.reduce((acc, it) => acc + (it.totalAmount || 0), 0);
          return {
            dateLabel: todayYmd,
            cashSales,
            qrisSales,
            cashCount: cashPaid.length,
            qrisCount: qrisPaid.length,
            orders: paidToday,
          };
        })()}
        cashierName={cashierUser.name}
        isSubmitting={isShiftSubmitting}
        error={shiftError}
        printMode={printMode}
        onPrintShift={() => {
          setPrintMode("shift");
          setTimeout(() => {
            if (typeof window !== "undefined") window.print();
          }, 80);
        }}
        onCloseShift={handleCloseShift}
        onClose={() => {
          if (!isShiftSubmitting) {
            setShowShiftModal(false);
            setShiftError("");
          }
        }}
      />

      {/* ========================================================= */}
      {/* 6B. MODAL KONFIRMASI BATAL PESANAN                        */}
      {/* ========================================================= */}
      {orderToCancel && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isCancellingOrder && setOrderToCancel(null)}
        >
          <div
            className="bg-[#21212F] border border-[#30313D] rounded-2xl w-full max-w-sm p-6 text-[#F8F9FC] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#F8F9FC]">
                Batalkan #{orderToCancel.ticketNumber}?
              </h3>
              <p className="text-xs text-[#A1A1B0] leading-relaxed">
                Pesanan akan ditandai dibatalkan dan tidak dapat dilanjutkan kembali.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isCancellingOrder}
                onClick={() => setOrderToCancel(null)}
                className="py-2.5 rounded-xl bg-[#17181F] hover:bg-[#292A35] border border-[#30313D] text-xs font-semibold text-[#F8F9FC] cursor-pointer disabled:opacity-50"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={isCancellingOrder}
                onClick={handleConfirmCancelOrder}
                className="py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {isCancellingOrder ? "Membatalkan..." : "Ya, Batalkan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 6C. MODAL KONFIRMASI MEJA SELESAI DIBERSIHKAN             */}
      {/* ========================================================= */}
      {cleaningTableToFree && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isUpdatingTable && setCleaningTableToFree(null)}
        >
          <div
            className="bg-[#21212F] border border-[#30313D] rounded-2xl w-full max-w-sm p-6 text-[#F8F9FC] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#F8F9FC]">
                Kosongkan Meja {cleaningTableToFree.number}?
              </h3>
              <p className="text-xs text-[#A1A1B0] leading-relaxed">
                Pastikan meja sudah selesai dibersihkan dan siap digunakan tamu baru.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isUpdatingTable}
                onClick={() => setCleaningTableToFree(null)}
                className="py-2.5 rounded-xl bg-[#17181F] hover:bg-[#292A35] border border-[#30313D] text-xs font-semibold text-[#F8F9FC] cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isUpdatingTable}
                onClick={handleConfirmFreeTable}
                className="py-2.5 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-xs font-semibold text-[#17181F] cursor-pointer disabled:opacity-50"
              >
                {isUpdatingTable ? "Menyimpan..." : "Tandai Kosong"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 7. MODAL KONFIRMASI LOGOUT KASIR                          */}
      {/* ========================================================= */}
      {showLogoutModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
          onClick={() => !isLoggingOut && setShowLogoutModal(false)}
        >
          <div
            className="bg-[#21212F] border border-[#30313D] rounded-3xl w-full max-w-sm p-6 text-[#F8F9FC] relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={isLoggingOut}
              onClick={() => setShowLogoutModal(false)}
              aria-label="Tutup dialog keluar"
              className="absolute top-4 right-4 p-2 text-[#A1A1B0] hover:text-[#F8F9FC] transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#F43F5E]/10 border border-[#F43F5E]/25 text-[#FB7185] flex items-center justify-center mb-4">
                <LogOut className="w-7 h-7" />
              </div>

              <h3 className="text-lg font-bold text-[#F8F9FC] mb-1">
                Keluar dari Sesi Kasir?
              </h3>
              <p className="text-xs text-[#A1A1B0] mb-4">
                Pastikan seluruh transaksi telah selesai dicatat sebelum keluar.
              </p>

              <div className="w-full bg-[#17181F] border border-[#30313D] rounded-2xl p-3 mb-5 flex items-center gap-3 text-left">
                <div className="w-9 h-9 rounded-full bg-[#21212F] border border-[#30313D] flex items-center justify-center shrink-0 overflow-hidden">
                  {cashierUser.image ? (
                    <img
                      src={cashierUser.image}
                      alt={cashierUser.name}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-xs font-bold text-[#FFD600]">
                      {cashierUser.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#F8F9FC] truncate">
                    {cashierUser.name}
                  </div>
                  {cashierUser.identifier && (
                    <div className="text-[11px] text-[#A1A1B0] truncate">
                      {cashierUser.identifier}
                    </div>
                  )}
                </div>
                <span className="text-[10px] font-semibold bg-[#FFD600]/15 text-[#FFD600] px-2 py-0.5 rounded-full border border-[#FFD600]/30">
                  Kasir
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 w-full">
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => setShowLogoutModal(false)}
                  className="py-2.5 px-4 rounded-xl bg-[#17181F] hover:bg-[#292A35] text-[#F8F9FC] text-xs font-semibold border border-[#30313D] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={handleLogout}
                  className="py-2.5 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isLoggingOut ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Memproses...</span>
                    </>
                  ) : (
                    <>
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Ya, Keluar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 8. MODAL SIMULASI QRIS KASIR (UAT — SAMA DENGAN TAKEAWAY) */}
      {/* ========================================================= */}
      <OrderingQrisSimulationModal
        key={qrisModalSession}
        open={qrisModalOpen}
        amount={grandTotal}
        serviceBadge={
          orderType === "Dine-In"
            ? `Dine-In · Meja ${tableNumber ? String(tableNumber).padStart(2, "0") : "-"}`
            : "Takeaway · Ambil di Counter"
        }
        isSubmitting={isSubmittingOrder}
        error={qrisModalError}
        copy={ORDERING_COPY.id.payment}
        onConfirmPaid={submitCashierOrder}
        onClose={() => {
          if (!isSubmittingOrder) {
            setQrisModalOpen(false);
            setQrisModalError("");
          }
        }}
      />
    </div>
  );
}
