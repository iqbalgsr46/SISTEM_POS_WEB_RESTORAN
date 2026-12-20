"use client";

import { useEffect, useState } from "react";

export const ORDERING_LANG_KEY = "elon_ordering_lang";
export const ORDERING_LANG_EVENT = "elon-ordering-lang-change";

export const SPICE_LEVELS = [
  "Level 0",
  "Level 1",
  "Level 2",
  "Level 3",
  "Level 4",
  "Level 6",
  "Level 8",
];

// Daftar mie di dalam setiap paket kombo (sesuai isi asli menu & gambar)
export const COMBO_NOODLE_CONFIG = {
  "combat-a": ["Full Stack"],
  "combat-b": ["Elon Dark Matter", "Tesla Reactor"],
  "combat-c": ["Full Stack", "Mars Colony Curry", "SpaceX Orbit Crunch"],
  "combat-d": ["Elon Dark Matter", "Tesla Reactor", "Full Stack", "Mars Colony Curry"],
};

// Terjemahan Inggris untuk nama pendek & deskripsi menu agar mode EN utuh
export const MENU_ITEM_EN_COPY = {
  "elon-dark-matter": {
    shortDesc: "Squid Ink Noodles & Garlic",
    description: "Squid ink black noodles topped with grilled chicken, mushrooms, and creamy garlic sauce. Bold savory flavor inspired by the mysteries of space.",
  },
  "tesla-reactor": {
    shortDesc: "Spicy Miso Butter & Egg",
    description: "Noodles tossed in spicy miso butter sauce with minced meat, soft-boiled egg, and scallions. Savory, creamy, and boldly spicy.",
  },
  "spacex-orbit-crunch": {
    shortDesc: "Crispy Nest Noodles & Beef",
    description: "Crispy golden noodle nest poured with rich savory sauce, tender beef, mushrooms, and vegetables. Crunchy meets tender in every bite.",
  },
  "full-stack": {
    shortDesc: "All-in-One Loaded Noodles",
    description: "Signature loaded noodles with grilled chicken, meatballs, crispy wontons, egg, and greens. Everything stacked in one hearty bowl.",
  },
  "mars-colony-curry": {
    shortDesc: "Rich Golden Mars Curry",
    description: "Noodles in thick golden curry broth with crispy chicken, sweet corn, and scallions. Warm, aromatic, and deeply satisfying.",
  },
  "rocket-pop-chicken": {
    shortDesc: "Crispy Chicken Spicy Glaze",
    description: "Crispy bite-sized chicken glazed in a savory sweet-and-spicy sauce that keeps you reaching for more.",
  },
  "orbit-crunch": {
    shortDesc: "Crispy Wontons & Spicy Mayo",
    description: "Thin golden fried wontons served with creamy spicy mayo dipping sauce.",
  },
  "fusion-cheese-bites": {
    shortDesc: "Crispy Melty Cheese Balls",
    description: "Golden crispy cheese bites filled with warm melted cheese, paired with savory cheese dip.",
  },
  "neuralink-enoki": {
    shortDesc: "Crispy Enoki & Mayo Dip",
    description: "Lightly battered crispy enoki mushrooms dusted with savory seasoning and served with spicy mayo dip.",
  },
  "mars-potato-wedges": {
    shortDesc: "Seasoned Wedges & Cheese Dip",
    description: "Thick-cut seasoned potato wedges served warm with creamy cheddar cheese sauce.",
  },
  "starlink-blue": {
    shortDesc: "Fresh Blue Lemon Soda",
    description: "Sparkling blue lemon soda served ice-cold with fresh lemon slices and mint.",
  },
  "grok-choco": {
    shortDesc: "Rich Creamy Chocolate",
    description: "Rich iced chocolate milk topped with silky cream and dark chocolate drizzle.",
  },
  "neuralink-matcha": {
    shortDesc: "Creamy Iced Matcha Latte",
    description: "Smooth Japanese matcha blended with chilled fresh milk for a refreshing earthy sweetness.",
  },
  "tesla-caramel-latte": {
    shortDesc: "Iced Espresso & Caramel",
    description: "Chilled espresso and milk swirled with rich sweet caramel sauce.",
  },
  "mars-strawberry-milk": {
    shortDesc: "Chilled Strawberry Milk",
    description: "Creamy cold milk infused with sweet fruity strawberry flavor and real berry bits.",
  },
  "air-putih": {
    shortDesc: "Chilled Mineral Water",
    description: "Refreshing bottled mineral water served chilled.",
  },
  "combat-a": {
    shortDesc: "Complete Meal for 1",
    description: "Value combo for 1: 1 Full Stack, 1 Fusion Cheese Bites, and 1 Tesla Caramel Latte. Everything you need in one set!",
  },
  "combat-b": {
    shortDesc: "Value Combo for 2",
    description: "Perfect combo for 2: 1 Elon Dark Matter, 1 Tesla Reactor, 1 Rocket Pop Chicken to share, plus 1 Starlink Blue and 1 Mars Strawberry Milk.",
  },
  "combat-c": {
    shortDesc: "Generous Combo for 3",
    description: "Complete combo for 3: 1 Full Stack, 1 Mars Colony Curry, 1 SpaceX Orbit Crunch, 2 snacks (Fusion Cheese Bites & Mars Potato Wedges), plus 1 Starlink Blue, 1 Neuralink Matcha, and 1 Grok Choco.",
  },
  "combat-d": {
    shortDesc: "Party Combo for 4",
    description: "Full feast for 4: 1 Elon Dark Matter, 1 Tesla Reactor, 1 Full Stack, 1 Mars Colony Curry, 2 snacks (Rocket Pop Chicken & Orbit Crunch), plus 1 Starlink Blue, 1 Mars Strawberry Milk, 1 Neuralink Matcha, and 1 Tesla Caramel Latte.",
  },
};

export const ORDERING_COPY = {
  id: {
    nav: {
      headline: "Lagi pengen Mie Elon Musk?",
      subtitle: "Pilih menu favoritmu, langsung kami siapkan.",
      searchRegionLabel: "Pencarian menu",
      searchLabel: "Cari menu",
      searchPlaceholder: "Cari menu favoritmu",
      clearLabel: "Hapus pencarian",
      notificationsLabel: "Lihat notifikasi promo",
      cartLabel: "Buka keranjang belanja",
      profileLabel: "Menu profil pelanggan",
      guestTitle: "Belum masuk",
      guestSubtitle: "Masuk untuk simpan riwayat pesanan.",
      signIn: "Masuk dengan Google",
      myProfile: "Profil Saya",
      orderHistory: "Riwayat Pesanan",
      languageLabel: "Bahasa",
      logout: "Keluar",
    },
    mode: {
      heading: "Mode Pesanan",
      dineIn: "Makan di Tempat",
      takeaway: "Bawa Pulang",
      table: "Meja",
      tableNumber: "Meja Nomor",
      pickupCounter: "Ambil di Counter",
      steps: {
        1: "Diterima",
        2: "Dimasak",
        3: "Siap",
      },
      viewAction: "Lihat",
    },
    offer: {
      badge: "PROMO SPESIAL",
      badgeSub: "• PAKET KOMBO",
      headlinePrefix: "Hemat hingga",
      headlineAccent: "30%",
      desc: "Khusus paket kombo pilihan.",
      descDesktop: "Makan bareng jadi lebih hemat setiap hari!",
      cta: "Lihat Kombo",
      saveBadge: "PROMO",
      offLabel: "KOMBO",
      perks: ["Mie Favorit", "Camilan Renyah", "Minuman Segar"],
      ariaLabel: "Promo Spesial Hemat hingga 30% Paket Kombo Pilihan",
    },
    hero: {
      cta: "Pesan Sekarang",
      prevSlide: "Banner sebelumnya",
      nextSlide: "Banner berikutnya",
      goToSlide: "Pindah ke banner promo",
      backToTop: "Kembali ke atas",
      banners: {
        "banner-1": {
          badge: "PAKET HEMAT",
          headlineWhite: "Makan Lengkap",
          headlineAccent: "Lebih Hemat!",
          description: "Mie, camilan, & minuman dalam satu paket.",
          watermark: "KOMBO",
        },
        "banner-2": {
          badge: "EKSTRA PEDAS",
          headlineWhite: "Pedas Gurih",
          headlineAccent: "Bikin Nagih!",
          description: "Cobain Tesla Reactor, favorit pecinta pedas.",
          watermark: "PEDAS",
        },
        "banner-3": {
          badge: "KEJU LUMER",
          headlineWhite: "Kriuk di Luar,",
          headlineAccent: "Lumer di Dalam!",
          description: "Camilan favorit buat teman makan mie.",
          watermark: "RENYAH",
        },
      },
      trustItems: [
        "Baru Dimasak Saat Dipesan",
        "Racikan Khas Mie Elon Musk",
        "Cepat, Praktis & Higienis",
      ],
      bestSeller: "TERLARIS",
      sideBanners: {
        "side-1": {
          badge: "MENU ANDALAN",
          subtitle: "Mie Komplit Spesial Developer",
          pill: "TERLARIS",
        },
        "side-2": {
          badge: "FAVORIT DINGIN",
          subtitle: "Soda Lemon Biru Segar",
          pill: "SEGAR DINGIN",
        },
      },
    },
    catalog: {
      all: "Semua",
      categories: {
        mie: "Mie",
        camilan: "Camilan",
        snack: "Camilan",
        beverage: "Minuman",
        beverages: "Minuman",
        minuman: "Minuman",
        dimsum: "Dimsum",
        combat: "Kombo",
      },
      headings: {
        search: "Hasil Pencarian",
        all: "Menu Populer",
        mie: "Pilihan Mie",
        dimsum: "Pilihan Dimsum",
        combat: "Paket Kombo",
        beverage: "Pilihan Minuman",
        beverages: "Pilihan Minuman",
        minuman: "Pilihan Minuman",
        camilan: "Pilihan Camilan",
        snack: "Pilihan Camilan",
        default: "Daftar Menu",
      },
      countSuffix: "menu tersedia",
      emptyTitle: "Menu tidak ditemukan",
      emptyDescPrefix: "Tidak ada menu yang cocok dengan",
      resetSearch: "Reset Pencarian",
      checkoutBar: "Bayar",
      itemSingular: "item",
      itemPlural: "item",
      beforeTaxHint: "sebelum pajak",
      addMenuAria: "Tambah",
      myCart: "Keranjang Saya",
      backToMenu: "Kembali ke Menu",
      backLabel: "Kembali",
    },
    customize: {
      spicyTitle: "Pilih Level Pedas",
      spicySubtitle: "Pilih 1 tingkat kepedasan",
      comboSpicyTitle: "Pilih Level Pedas Mie",
      comboSpicySubtitle: "Atur level pedas untuk setiap mangkuk mie di paket ini",
      chefNotesTitle: "Catatan untuk Koki",
      chefNotesSubtitle: "Opsional, tulis permintaan khusus",
      chefNotesPlaceholder: "Contoh: Pisah sambal, tanpa daun bawang, kuah hangat...",
      snackNotesTitle: "Catatan untuk Koki",
      snackNotesSubtitle: "Opsional, tulis permintaan khusus",
      snackNotesPlaceholder: "Contoh: Saus dipisah, tanpa taburan pedas, dsb...",
      drinkNotesTitle: "Catatan untuk Barista",
      drinkNotesSubtitle: "Opsional, tulis permintaan khusus",
      drinkNotesPlaceholder: "Contoh: Es sedikit, kurang manis, tanpa es, dsb...",
      quantity: "Jumlah Pesanan",
      addOrder: "Tambah ke Keranjang",
      saveChanges: "Simpan Perubahan",
      decreaseQty: "Kurangi Jumlah",
      increaseQty: "Tambah Jumlah",
      close: "Tutup",
    },
    cart: {
      emptyTitle: "Keranjang masih kosong",
      emptyDesc: "Pilih menu favorit untuk menambahkan ke keranjang.",
      exploreCta: "+ Jelajahi Menu",
      selectAll: "Semua",
      subtotal: "Subtotal",
      tax: "Pajak 10%",
      total: "Total",
      checkout: "Lanjut",
      notePrefix: "Catatan:",
      editNoteLabel: "Ubah Catatan",
      defaultSnackVariant: "Porsi Standar",
      defaultDrinkVariant: "Dingin",
      defaultComboVariant: "Paket Kombo",
      selectAria: "Pilih menu untuk checkout",
      deselectAria: "Batal pilih menu",
      deleteAria: "Hapus menu dari keranjang",
      deletedToastPrefix: "dihapus dari keranjang",
      undo: "Urungkan",
    },
    review: {
      title: "Review Pesanan",
      backToMenu: "Kembali ke Menu",
      orderType: "Jenis Pesanan",
      orderedItems: "Menu Dipesan",
      addMore: "+ Tambah Menu",
      emptySelected: "Belum ada menu yang dipilih.",
      billDetails: "Rincian Tagihan",
      subtotal: "Subtotal",
      tax: "Pajak Resto (10%)",
      totalPayment: "Total Pembayaran",
      totalBill: "Total Tagihan",
      continuePayment: "Lanjutkan Pembayaran",
    },
    payment: {
      title: "Pembayaran",
      backToReview: "Kembali ke Review Pesanan",
      customerInfo: "Informasi Pelanggan",
      requiredHint: "* Wajib diisi",
      fullNameLabel: "Nama Lengkap",
      fullNamePlaceholder: "Masukkan nama lengkap Anda",
      nameRequiredError: "Nama lengkap wajib diisi sebelum melanjutkan.",
      phoneLabel: "No. WhatsApp (Opsional · info promo)",
      phonePlaceholder: "08xxxxxxxxxx",
      notesLabel: "Catatan Tambahan (Opsional)",
      notesPlaceholder: "Catatan tambahan untuk pesanan...",
      methodTitle: "Pilih Metode Pembayaran",
      qrisTitle: "QRIS",
      qrisDesc: "Bayar cepat & otomatis terverifikasi (GoPay, OVO, DANA, m-Banking).",
      cashTitle: "Tunai di Kasir",
      cashDesc: "Pembayaran tunai diselesaikan langsung di kasir setelah pesanan dibuat.",
      billSummary: "Ringkasan Tagihan",
      subtotal: "Subtotal",
      tax: "Pajak Resto (10%)",
      totalPayment: "Total Tagihan",
      payNow: "Bayar Sekarang",
      placeOrderCash: "Buat Pesanan",
      processing: "Memproses...",
      emptyCartError: "Pilih minimal satu item di keranjang sebelum melanjutkan.",
      qrisSimBadge: "Simulasi UAT",
      qrisSimTitle: "Pembayaran QRIS",
      qrisSimNotice: "Simulasi UAT · Jangan transfer uang sungguhan.",
      qrisSimExpiresIn: "Sisa waktu",
      qrisSimExpiredTitle: "QRIS Kedaluwarsa",
      qrisSimExpiredDesc: "Waktu simulasi habis. Tidak ada transaksi yang dibuat.",
      qrisSimPaySuccess: "Simulasikan pembayaran berhasil",
      qrisSimExpireNow: "Uji kedaluwarsa",
      qrisSimRegenerate: "Buat ulang QR",
      qrisSimCancel: "Ganti metode",
      qrisSimMockAria: "Kode QR mock untuk simulasi pembayaran UAT",
    },
    notifications: {
      title: "Notifikasi",
      backLabel: "Kembali ke Menu",
      filters: {
        all: "Semua",
        kitchen: "Dapur & Saji",
        order: "Pesanan & Bayar",
      },
      markAllRead: "Tandai Dibaca",
      clearAll: "Hapus Semua",
      emptyTitle: "Belum Ada Notifikasi",
      emptyDesc: "Pembaruan status pesanan dan info promo akan muncul di sini.",
      emptyFilterTitle: "Tidak Ada Notifikasi di Kategori Ini",
      exploreMenu: "Jelajahi Menu",
      listAriaLabel: "Daftar notifikasi pesanan",
      unreadLabel: "Belum dibaca",
      orderPrefix: "Pesanan",
      viewStatus: "Lihat status",
      pushTitle: "Notifikasi Browser",
      pushGrantedDesktop: "Pembaruan status dapur akan tampil otomatis di perangkat ini.",
      pushBlockedDesktop: "Izin notifikasi diblokir pada pengaturan browser Anda.",
      pushUnsupportedDesktop: "Browser ini belum mendukung push notification.",
      pushDefaultDesktop: "Aktifkan notifikasi agar tetap mendapat kabar saat pesanan siap saji.",
      pushEnableFull: "Aktifkan Notifikasi",
      pushGrantedMobile: "Notifikasi browser sudah aktif.",
      pushBlockedMobile: "Izin notifikasi browser diblokir.",
      pushUnsupportedMobile: "Perangkat tidak mendukung notifikasi browser.",
      pushDefaultMobile: "Aktifkan notifikasi browser untuk update saat layar mati.",
      pushEnableShort: "Aktifkan",
    },
  },
  en: {
    nav: {
      headline: "Craving Mie Elon Musk?",
      subtitle: "Delicious favorites, prepared fresh for you.",
      searchRegionLabel: "Menu search",
      searchLabel: "Search menu",
      searchPlaceholder: "Search your favorite menu",
      clearLabel: "Clear search",
      notificationsLabel: "View promo notifications",
      cartLabel: "Open shopping cart",
      profileLabel: "Customer profile menu",
      guestTitle: "Not signed in",
      guestSubtitle: "Sign in to save your order history.",
      signIn: "Continue with Google",
      myProfile: "My Profile",
      orderHistory: "Order History",
      languageLabel: "Language",
      logout: "Sign Out",
    },
    mode: {
      heading: "Order Mode",
      dineIn: "Dine-In",
      takeaway: "Takeaway",
      table: "Table",
      tableNumber: "Table Number",
      pickupCounter: "Pickup Counter",
      steps: {
        1: "Received",
        2: "Cooking",
        3: "Ready",
      },
      viewAction: "View",
    },
    offer: {
      badge: "EXCLUSIVE OFFER",
      badgeSub: "• COMBO DEALS",
      headlinePrefix: "Save up to",
      headlineAccent: "30%",
      desc: "On selected combo meals.",
      descDesktop: "Eat together and save more every day!",
      cta: "View Combos",
      saveBadge: "DEAL",
      offLabel: "COMBO",
      perks: ["Favorite Noodle", "Crispy Snack", "Fresh Drink"],
      ariaLabel: "Exclusive Offer Save up to 30% on Selected Combo Meals",
    },
    hero: {
      cta: "Order Now",
      prevSlide: "Previous banner",
      nextSlide: "Next banner",
      goToSlide: "Go to promo banner",
      backToTop: "Back to top",
      banners: {
        "banner-1": {
          badge: "VALUE COMBO",
          headlineWhite: "Full Meal,",
          headlineAccent: "Save More!",
          description: "Noodles, snack & drink in one set.",
          watermark: "COMBO",
        },
        "banner-2": {
          badge: "EXTRA SPICY",
          headlineWhite: "Spicy & Savory,",
          headlineAccent: "Hard to Resist!",
          description: "Try Tesla Reactor, a spice lover's pick.",
          watermark: "SPICY",
        },
        "banner-3": {
          badge: "MELTY CHEESE",
          headlineWhite: "Crispy Outside,",
          headlineAccent: "Melty Inside!",
          description: "The perfect side for your noodles.",
          watermark: "CRISPY",
        },
      },
      trustItems: [
        "Freshly Cooked to Order",
        "Signature Mie Elon Musk Spices",
        "Fast, Easy & Hygienic",
      ],
      bestSeller: "BEST SELLER",
      sideBanners: {
        "side-1": {
          badge: "SIGNATURE",
          subtitle: "Special Full Stack Noodles",
          pill: "BEST SELLER",
        },
        "side-2": {
          badge: "CHILLED PICK",
          subtitle: "Fresh Blue Lemon Soda",
          pill: "ICE COLD",
        },
      },
    },
    catalog: {
      all: "All",
      categories: {
        mie: "Noodles",
        camilan: "Snacks",
        snack: "Snacks",
        beverage: "Drinks",
        beverages: "Drinks",
        minuman: "Drinks",
        dimsum: "Dimsum",
        combat: "Combos",
      },
      headings: {
        search: "Search Results",
        all: "Popular Meals",
        mie: "Noodles",
        dimsum: "Dimsum Selection",
        combat: "Combo Meals",
        beverage: "Drinks",
        beverages: "Drinks",
        minuman: "Drinks",
        camilan: "Snacks",
        snack: "Snacks",
        default: "Menu List",
      },
      countSuffix: "items available",
      emptyTitle: "No menu found",
      emptyDescPrefix: "No items match",
      resetSearch: "Reset Search",
      checkoutBar: "Checkout",
      itemSingular: "item",
      itemPlural: "items",
      beforeTaxHint: "before tax",
      addMenuAria: "Add",
      myCart: "My Cart",
      backToMenu: "Back to Menu",
      backLabel: "Back",
    },
    customize: {
      spicyTitle: "Choose Spice Level",
      spicySubtitle: "Pick 1 spice level",
      comboSpicyTitle: "Choose Noodle Spice Levels",
      comboSpicySubtitle: "Pick a spice level for each noodle bowl in this combo",
      chefNotesTitle: "Chef Notes",
      chefNotesSubtitle: "Optional, add special requests",
      chefNotesPlaceholder: "Example: Sauce on the side, no scallions, warm broth...",
      snackNotesTitle: "Chef Notes",
      snackNotesSubtitle: "Optional, add special requests",
      snackNotesPlaceholder: "Example: Dipping sauce on the side, less seasoning, etc...",
      drinkNotesTitle: "Barista Notes",
      drinkNotesSubtitle: "Optional, add special requests",
      drinkNotesPlaceholder: "Example: Less ice, less sugar, no ice, etc...",
      quantity: "Quantity",
      addOrder: "Add to Cart",
      saveChanges: "Save Changes",
      decreaseQty: "Decrease Quantity",
      increaseQty: "Increase Quantity",
      close: "Close",
    },
    cart: {
      emptyTitle: "Your cart is empty",
      emptyDesc: "Pick your favorite items to add them to your cart.",
      exploreCta: "+ Browse Menu",
      selectAll: "All",
      subtotal: "Subtotal",
      tax: "Tax 10%",
      total: "Total",
      checkout: "Next",
      notePrefix: "Note:",
      editNoteLabel: "Edit Note",
      defaultSnackVariant: "Regular Portion",
      defaultDrinkVariant: "Iced",
      defaultComboVariant: "Combo Set",
      selectAria: "Select item for checkout",
      deselectAria: "Deselect item",
      deleteAria: "Remove item from cart",
      deletedToastPrefix: "removed from cart",
      undo: "Undo",
    },
    review: {
      title: "Order Review",
      backToMenu: "Back to Menu",
      orderType: "Order Type",
      orderedItems: "Selected Items",
      addMore: "+ Add Items",
      emptySelected: "No items selected yet.",
      billDetails: "Bill Details",
      subtotal: "Subtotal",
      tax: "Restaurant Tax (10%)",
      totalPayment: "Total Payment",
      totalBill: "Total Bill",
      continuePayment: "Proceed to Payment",
    },
    payment: {
      title: "Payment",
      backToReview: "Back to Order Review",
      customerInfo: "Customer Information",
      requiredHint: "* Required",
      fullNameLabel: "Full Name",
      fullNamePlaceholder: "Enter your full name",
      nameRequiredError: "Full name is required before continuing.",
      phoneLabel: "WhatsApp (Optional · promo info)",
      phonePlaceholder: "08xxxxxxxxxx",
      notesLabel: "Additional Notes (Optional)",
      notesPlaceholder: "Additional notes for your order...",
      methodTitle: "Choose Payment Method",
      qrisTitle: "QRIS",
      qrisDesc: "Fast & auto-verified payment (GoPay, OVO, DANA, m-Banking).",
      cashTitle: "Pay Cash at Counter",
      cashDesc: "Pay in cash directly at the cashier after placing your order.",
      billSummary: "Bill Summary",
      subtotal: "Subtotal",
      tax: "Restaurant Tax (10%)",
      totalPayment: "Total Payment",
      payNow: "Pay Now",
      placeOrderCash: "Place Order",
      processing: "Processing...",
      emptyCartError: "Please select at least one item in your cart before continuing.",
      qrisSimBadge: "UAT Simulation",
      qrisSimTitle: "QRIS Payment",
      qrisSimNotice: "UAT Simulation · Do not transfer real funds.",
      qrisSimExpiresIn: "Time left",
      qrisSimExpiredTitle: "QRIS Expired",
      qrisSimExpiredDesc: "The simulated timer ended. No transaction was created.",
      qrisSimPaySuccess: "Simulate payment success",
      qrisSimExpireNow: "Test expired",
      qrisSimRegenerate: "Regenerate QR",
      qrisSimCancel: "Change method",
      qrisSimMockAria: "Mock QR code for UAT payment simulation",
    },
    notifications: {
      title: "Notifications",
      backLabel: "Back to Menu",
      filters: {
        all: "All",
        kitchen: "Kitchen & Ready",
        order: "Order & Payment",
      },
      markAllRead: "Mark All Read",
      clearAll: "Clear All",
      emptyTitle: "No Notifications Yet",
      emptyDesc: "Order status updates and promo info will appear here.",
      emptyFilterTitle: "No Notifications in This Category",
      exploreMenu: "Browse Menu",
      listAriaLabel: "Order notification list",
      unreadLabel: "Unread",
      orderPrefix: "Order",
      viewStatus: "View status",
      pushTitle: "Browser Notifications",
      pushGrantedDesktop: "Kitchen status updates will appear automatically on this device.",
      pushBlockedDesktop: "Notification permission is blocked in your browser settings.",
      pushUnsupportedDesktop: "This browser does not support push notifications yet.",
      pushDefaultDesktop: "Enable notifications to stay updated when your order is ready.",
      pushEnableFull: "Enable Notifications",
      pushGrantedMobile: "Browser notifications are active.",
      pushBlockedMobile: "Browser notification permission is blocked.",
      pushUnsupportedMobile: "This device does not support browser notifications.",
      pushDefaultMobile: "Enable browser notifications for updates while your screen is off.",
      pushEnableShort: "Enable",
    },
  },
};

export const ORDERING_NAV_COPY = {
  id: ORDERING_COPY.id.nav,
  en: ORDERING_COPY.en.nav,
};

export function getItemStockKey(item) {
  const raw = String(item?.stockId || item?.stock_id || item?.itemId || item?.id || "").toLowerCase();
  return raw.replace(/^(takeaway|dine_in|dine-in|kios|pos)-/, "");
}

export function formatDisplayMenuName(rawName) {
  if (!rawName) return "Menu Pilihan";
  return String(rawName)
    .toLowerCase()
    .split(" ")
    .map((w) => {
      if (w === "spacex") return "SpaceX";
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
}

export function getLocalizedMenuCopy(item, lang = "id") {
  const key = getItemStockKey(item);
  if (lang === "en" && MENU_ITEM_EN_COPY[key]) {
    return MENU_ITEM_EN_COPY[key];
  }
  return {
    shortDesc: item?.shortDesc || "",
    description: item?.description || "",
  };
}

export function getOrderingGreeting(lang, firstName = "") {
  const hour = new Date().getHours();
  let base;
  if (lang === "en") {
    if (hour >= 4 && hour < 12) base = "Good Morning";
    else if (hour >= 12 && hour < 17) base = "Good Afternoon";
    else base = "Good Evening";
  } else {
    if (hour >= 4 && hour < 12) base = "Selamat Pagi";
    else if (hour >= 12 && hour < 15) base = "Selamat Siang";
    else if (hour >= 15 && hour < 18) base = "Selamat Sore";
    else base = "Selamat Malam";
  }
  return firstName ? `${base}, ${firstName}!` : `${base}!`;
}

export function readOrderingLanguage() {
  try {
    const saved = localStorage.getItem(ORDERING_LANG_KEY);
    return saved === "en" ? "en" : "id";
  } catch {
    return "id";
  }
}

export function saveOrderingLanguage(nextLang) {
  const normalized = nextLang === "en" ? "en" : "id";
  try {
    localStorage.setItem(ORDERING_LANG_KEY, normalized);
    window.dispatchEvent(new CustomEvent(ORDERING_LANG_EVENT, { detail: normalized }));
  } catch {
    /* abaikan error akses storage */
  }
  return normalized;
}

export function isDrinkMenuItem(item) {
  const cat = String(item?.categoryId || item?.category_id || "").toLowerCase();
  if (cat === "minuman" || cat === "beverage" || cat === "beverages") return true;
  if (!cat && String(item?.station || "").toLowerCase() === "bar") return true;
  const key = getItemStockKey(item);
  return ["starlink-blue", "grok-choco", "neuralink-matcha", "tesla-caramel-latte", "mars-strawberry-milk", "air-putih"].includes(key);
}

export function isSnackMenuItem(item) {
  const cat = String(item?.categoryId || item?.category_id || "").toLowerCase();
  if (cat === "camilan" || cat === "snack" || cat === "dimsum") return true;
  const key = getItemStockKey(item);
  return ["rocket-pop-chicken", "orbit-crunch", "fusion-cheese-bites", "neuralink-enoki", "mars-potato-wedges"].includes(key);
}

export function isComboMenuItem(item) {
  if (item?.isCombo) return true;
  const cat = String(item?.categoryId || item?.category_id || "").toLowerCase();
  if (cat === "combat" || cat === "combo" || cat === "kombo") return true;
  const key = getItemStockKey(item);
  return Boolean(COMBO_NOODLE_CONFIG[key]) || key.startsWith("combat-");
}

export function getComboNoodles(item) {
  const key = getItemStockKey(item);
  return COMBO_NOODLE_CONFIG[key] || [];
}

export function canCustomizeSpiceLevel(item) {
  if (!item || isComboMenuItem(item) || isDrinkMenuItem(item) || isSnackMenuItem(item)) return false;
  const cat = String(item?.categoryId || item?.category_id || "").toLowerCase();
  return cat === "mie" || item.canCustomLevel === true;
}

export function getCleanDefaultVariants(item) {
  if (isComboMenuItem(item)) {
    const noodles = getComboNoodles(item);
    return noodles.map((noodle) => `${noodle}: Level 1`);
  }
  if (canCustomizeSpiceLevel(item)) {
    return ["Level 1"];
  }
  // Camilan & minuman tidak pernah diberi Level Pedas
  return [];
}

export function formatCartItemVariant(cartItem, lang = "id") {
  const c = ORDERING_COPY[lang]?.cart || ORDERING_COPY.id.cart;
  if (Array.isArray(cartItem?.variants) && cartItem.variants.length > 0) {
    const cleaned = cartItem.variants
      .map((v) => (typeof v === "string" ? v.trim() : (v?.name || v?.label || "").trim()))
      .filter(Boolean);
    if (cleaned.length > 0) {
      return cleaned.join(", ");
    }
  }
  if (isComboMenuItem(cartItem)) return c.defaultComboVariant;
  if (isDrinkMenuItem(cartItem)) return c.defaultDrinkVariant;
  if (isSnackMenuItem(cartItem)) return c.defaultSnackVariant;
  if (canCustomizeSpiceLevel(cartItem)) return "Level 1";
  return c.defaultSnackVariant;
}

export function getCustomizeNotesCopy(item, customizeCopy) {
  if (isDrinkMenuItem(item)) {
    return {
      title: customizeCopy.drinkNotesTitle,
      subtitle: customizeCopy.drinkNotesSubtitle,
      placeholder: customizeCopy.drinkNotesPlaceholder,
    };
  }
  if (isSnackMenuItem(item)) {
    return {
      title: customizeCopy.snackNotesTitle,
      subtitle: customizeCopy.snackNotesSubtitle,
      placeholder: customizeCopy.snackNotesPlaceholder,
    };
  }
  return {
    title: customizeCopy.chefNotesTitle,
    subtitle: customizeCopy.chefNotesSubtitle,
    placeholder: customizeCopy.chefNotesPlaceholder,
  };
}

export function useOrderingLanguage() {
  const [lang, setLang] = useState("id");

  useEffect(() => {
    setLang(readOrderingLanguage());

    const handleLangEvent = (event) => {
      setLang(event.detail === "en" ? "en" : "id");
    };
    const handleStorage = (event) => {
      if (event.key === ORDERING_LANG_KEY) {
        setLang(event.newValue === "en" ? "en" : "id");
      }
    };

    window.addEventListener(ORDERING_LANG_EVENT, handleLangEvent);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(ORDERING_LANG_EVENT, handleLangEvent);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  return {
    lang,
    copy: ORDERING_COPY[lang],
    setLanguage: (nextLang) => setLang(saveOrderingLanguage(nextLang)),
  };
}
