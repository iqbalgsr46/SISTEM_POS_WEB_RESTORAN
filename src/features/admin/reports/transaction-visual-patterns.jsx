"use client";

export {
  BlueprintGridTexture,
  CardShineOverlay,
  KPI_CARD_HOVER,
  PANEL_HOVER,
  TopographicTexture,
} from '@/features/admin/reports/sales-visual-patterns';

export function AmberWaveTexture() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.18]"
      viewBox="0 0 280 140"
      preserveAspectRatio="none"
    >
      <path d="M-10 75 Q 55 35, 130 72 T 290 56" fill="none" stroke="#FEF3C7" strokeWidth="1.5" />
      <path d="M-10 98 Q 70 58, 150 94 T 290 82" fill="none" stroke="#FDE68A" strokeWidth="1.2" />
      <path d="M-10 120 Q 85 84, 170 116 T 290 106" fill="none" stroke="#FCD34D" strokeWidth="1" />
    </svg>
  );
}

export function CrimsonDiagonalTexture() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="txCrimsonDiag" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="16" stroke="#FECACA" strokeWidth="1.2" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#txCrimsonDiag)" />
      <polygon points="210,12 260,34 238,88 188,66" fill="none" stroke="#FEE2E2" strokeWidth="1.1" opacity="0.55" />
    </svg>
  );
}

export function VioletCircularTexture() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.18]"
      viewBox="0 0 280 140"
      preserveAspectRatio="none"
    >
      <circle cx="228" cy="28" r="56" fill="none" stroke="#EDE9FE" strokeWidth="1.2" />
      <circle cx="228" cy="28" r="36" fill="none" stroke="#DDD6FE" strokeWidth="1" />
      <circle cx="228" cy="28" r="18" fill="none" stroke="#C4B5FD" strokeWidth="0.9" />
      <circle cx="48" cy="126" r="32" fill="none" stroke="#DDD6FE" strokeWidth="0.9" opacity="0.65" />
    </svg>
  );
}

export function SoftCrimsonPanelTexture() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14] dark:opacity-[0.09]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="txCancelPanelGeo" width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#FCA5A5" strokeWidth="0.7" />
          <circle cx="14" cy="14" r="1.1" fill="#F87171" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#txCancelPanelGeo)" />
    </svg>
  );
}

export const ORDER_STATUS_META = {
  PENDING: {
    label: 'Menunggu',
    color: '#2563EB',
    gradFrom: '#1D4ED8',
    gradTo: '#60A5FA',
    pillClass:
      'bg-gradient-to-r from-blue-50 to-blue-100/80 dark:from-blue-950/70 dark:to-blue-900/50 text-[#1D4ED8] dark:text-blue-300 border-blue-200/80 dark:border-blue-800/70',
  },
  PROCESSING: {
    label: 'Diproses',
    color: '#7C3AED',
    gradFrom: '#6D28D9',
    gradTo: '#A78BFA',
    pillClass:
      'bg-gradient-to-r from-violet-50 to-violet-100/80 dark:from-violet-950/70 dark:to-violet-900/50 text-violet-700 dark:text-violet-300 border-violet-200/80 dark:border-violet-800/70',
  },
  COOKING: {
    label: 'Dimasak',
    color: '#2563EB',
    gradFrom: '#1D4ED8',
    gradTo: '#60A5FA',
    pillClass:
      'bg-gradient-to-r from-blue-50 to-blue-100/80 dark:from-blue-950/70 dark:to-blue-900/50 text-[#1D4ED8] dark:text-blue-300 border-blue-200/80 dark:border-blue-800/70',
  },
  READY: {
    label: 'Siap Saji',
    color: '#D97706',
    gradFrom: '#B45309',
    gradTo: '#FBBF24',
    pillClass:
      'bg-gradient-to-r from-amber-50 to-amber-100/80 dark:from-amber-950/70 dark:to-amber-900/50 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/70',
  },
  COMPLETED: {
    label: 'Selesai',
    color: '#059669',
    gradFrom: '#047857',
    gradTo: '#34D399',
    pillClass:
      'bg-gradient-to-r from-emerald-50 to-emerald-100/80 dark:from-emerald-950/70 dark:to-emerald-900/50 text-[#047857] dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/70',
  },
  CANCELLED: {
    label: 'Dibatalkan',
    color: '#DC2626',
    gradFrom: '#B91C1C',
    gradTo: '#F87171',
    pillClass:
      'bg-gradient-to-r from-rose-50 to-red-100/80 dark:from-rose-950/70 dark:to-red-900/50 text-[#B91C1C] dark:text-rose-300 border-rose-200/80 dark:border-rose-800/70',
  },
};

export const PAYMENT_STATUS_META = {
  PAID: {
    label: 'Lunas',
    color: '#2563EB',
    gradFrom: '#1D4ED8',
    gradTo: '#60A5FA',
    pillClass:
      'bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/70 dark:to-indigo-900/50 text-[#1D4ED8] dark:text-blue-300 border-blue-200/80 dark:border-blue-800/70',
  },
  PENDING: {
    label: 'Belum Dibayar',
    color: '#7C3AED',
    gradFrom: '#6D28D9',
    gradTo: '#A78BFA',
    pillClass:
      'bg-gradient-to-r from-violet-50 to-purple-100/80 dark:from-violet-950/70 dark:to-purple-900/50 text-violet-700 dark:text-violet-300 border-violet-200/80 dark:border-violet-800/70',
  },
  UNPAID: {
    label: 'Belum Dibayar',
    color: '#7C3AED',
    gradFrom: '#6D28D9',
    gradTo: '#A78BFA',
    pillClass:
      'bg-gradient-to-r from-violet-50 to-purple-100/80 dark:from-violet-950/70 dark:to-purple-900/50 text-violet-700 dark:text-violet-300 border-violet-200/80 dark:border-violet-800/70',
  },
  FAILED: {
    label: 'Gagal',
    color: '#DC2626',
    gradFrom: '#B91C1C',
    gradTo: '#F87171',
    pillClass:
      'bg-gradient-to-r from-rose-50 to-red-100/80 dark:from-rose-950/70 dark:to-red-900/50 text-[#B91C1C] dark:text-rose-300 border-rose-200/80 dark:border-rose-800/70',
  },
};
