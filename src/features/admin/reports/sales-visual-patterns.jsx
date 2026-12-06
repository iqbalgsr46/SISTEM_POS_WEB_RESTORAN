"use client";

export const KPI_CARD_HOVER =
  'relative overflow-hidden rounded-[18px] transition-[box-shadow,border-color] duration-200 motion-reduce:transition-none';

export const PANEL_HOVER =
  'relative flex h-full min-w-0 max-w-full flex-col justify-between rounded-[18px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 sm:p-[20px] shadow-xs';

export function CardShineOverlay() {
  return null;
}

export function TopographicTexture() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
      preserveAspectRatio="none"
      viewBox="0 0 400 160"
    >
      <path d="M-20 40 Q 80 10, 180 45 T 420 30" fill="none" stroke="#A7F3D0" strokeWidth="1.2" />
      <path d="M-20 68 Q 95 25, 200 68 T 420 58" fill="none" stroke="#A7F3D0" strokeWidth="1" />
      <path d="M-20 96 Q 110 48, 225 94 T 420 88" fill="none" stroke="#6EE7B7" strokeWidth="1" />
      <path d="M-20 124 Q 130 78, 240 120 T 420 116" fill="none" stroke="#6EE7B7" strokeWidth="0.9" />
      <path d="M260 -10 C 310 35, 340 80, 410 140" fill="none" stroke="#ECFDF5" strokeWidth="0.8" />
    </svg>
  );
}

export function BlueprintGridTexture() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="salesBlueprintGrid" width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M 22 0 L 0 0 0 22" fill="none" stroke="#93C5FD" strokeWidth="0.8" />
          <circle cx="0" cy="0" r="1.1" fill="#DBEAFE" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#salesBlueprintGrid)" />
    </svg>
  );
}

export function GeometricAbstractTexture() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16] dark:opacity-[0.12]"
      viewBox="0 0 240 120"
      preserveAspectRatio="none"
    >
      <polygon points="180,10 230,35 205,85 155,60" fill="none" stroke="#3B82F6" strokeWidth="1.2" />
      <circle cx="205" cy="95" r="24" fill="none" stroke="#60A5FA" strokeWidth="1" />
      <polygon points="120,90 150,115 95,118" fill="none" stroke="#93C5FD" strokeWidth="1" />
    </svg>
  );
}

export function AbstractWavesTexture() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16] dark:opacity-[0.12]"
      viewBox="0 0 240 120"
      preserveAspectRatio="none"
    >
      <path d="M0 88 Q 60 56, 120 84 T 240 72" fill="none" stroke="#059669" strokeWidth="1.3" />
      <path d="M0 104 Q 70 72, 140 98 T 240 90" fill="none" stroke="#34D399" strokeWidth="1.1" />
    </svg>
  );
}

export function SilverDiagonalTexture() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14] dark:opacity-[0.1]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="salesSilverDiag" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="14" stroke="#94A3B8" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#salesSilverDiag)" />
    </svg>
  );
}

const CATEGORY_PALETTE = {
  makanan: { from: '#047857', to: '#34D399', badgeBg: 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-emerald-400' },
  minuman: { from: '#1D4ED8', to: '#60A5FA', badgeBg: 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-400' },
  cemilan: { from: '#6D28D9', to: '#A78BFA', badgeBg: 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300' },
  snack: { from: '#6D28D9', to: '#A78BFA', badgeBg: 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300' },
  combat: { from: '#B45309', to: '#FBBF24', badgeBg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300' },
  paket: { from: '#B45309', to: '#FBBF24', badgeBg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300' },
};

const EXTRA_PALETTES = [
  { from: '#0F766E', to: '#2DD4BF', badgeBg: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300' },
  { from: '#0E7490', to: '#22D3EE', badgeBg: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300' },
];

export function getCategoryStyle(categoryName) {
  const key = String(categoryName || '').trim().toLowerCase();
  if (CATEGORY_PALETTE[key]) return CATEGORY_PALETTE[key];
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return EXTRA_PALETTES[hash % EXTRA_PALETTES.length];
}
