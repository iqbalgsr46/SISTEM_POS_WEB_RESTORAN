"use client";

export function OrderBlueprintSvg() {
  return (
    <svg
      viewBox="0 0 360 180"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-50"
      aria-hidden="true"
    >
      <defs>
        <pattern id="bpMinorGrid" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#93C5FD" strokeWidth="0.45" strokeOpacity="0.22" />
        </pattern>
        <pattern id="bpMajorGrid" width="64" height="64" patternUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="url(#bpMinorGrid)" />
          <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#BFDBFE" strokeWidth="0.8" strokeOpacity="0.28" />
        </pattern>
        <radialGradient id="bpMask" cx="72%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.35" />
          <stop offset="65%" stopColor="#1D4ED8" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="180" fill="url(#bpMajorGrid)" />
      <rect width="360" height="180" fill="url(#bpMask)" />
      <g stroke="#DBEAFE" strokeOpacity="0.24" strokeWidth="0.8" fill="none">
        <line x1="210" y1="0" x2="360" y2="150" strokeDasharray="3 3" />
        <circle cx="256" cy="64" r="18" strokeDasharray="2 2" />
        <path d="M251,64 H261 M256,59 V69" />
      </g>
    </svg>
  );
}
