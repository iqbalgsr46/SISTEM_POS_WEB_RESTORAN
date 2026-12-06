"use client";

export function TableGeometricSvg() {
  return (
    <svg
      viewBox="0 0 360 180"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
      aria-hidden="true"
    >
      <defs>
        <pattern id="amberLattice" width="32" height="32" patternUnits="userSpaceOnUse">
          <path
            d="M16 0 L32 16 L16 32 L0 16 Z"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="0.7"
            strokeOpacity="0.28"
          />
          <circle cx="16" cy="16" r="1.2" fill="#FEF08A" fillOpacity="0.3" />
        </pattern>
        <radialGradient id="amberSpotlight" cx="76%" cy="55%" r="65%">
          <stop offset="0%" stopColor="#FCD34D" stopOpacity="0.35" />
          <stop offset="60%" stopColor="#B45309" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#451A03" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="180" fill="url(#amberLattice)" />
      <rect width="360" height="180" fill="url(#amberSpotlight)" />
    </svg>
  );
}
