"use client";

export function RevenueTopographicSvg() {
  return (
    <svg
      viewBox="0 0 360 180"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-55 mix-blend-screen"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="topoGlow" cx="78%" cy="22%" r="65%">
          <stop offset="0%" stopColor="#5EEAD4" stopOpacity="0.45" />
          <stop offset="60%" stopColor="#14B8A6" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#042F2E" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="180" fill="url(#topoGlow)" />
      <g fill="none" stroke="#99F6E4" strokeLinecap="round">
        <path d="M180,-20 C215,15 245,45 295,48 C335,50 355,20 375,5" strokeWidth="0.9" opacity="0.28" />
        <path d="M196,-20 C226,12 252,36 294,38 C328,40 348,16 372,0" strokeWidth="0.85" opacity="0.24" />
        <path d="M214,-18 C238,8 260,28 294,29 C322,30 340,12 365,-5" strokeWidth="0.8" opacity="0.2" />
        <path d="M234,-15 C254,4 272,19 296,20 C318,21 334,8 355,-8" strokeWidth="0.75" opacity="0.18" />
        <path d="M162,-22 C202,22 238,58 298,60 C342,62 365,30 385,14" strokeWidth="1" opacity="0.22" />
        <path d="M142,-20 C186,32 232,74 302,74 C350,74 374,42 392,26" strokeWidth="0.9" opacity="0.16" />
        <path d="M-20,115 C30,102 68,125 110,152 C142,172 182,175 215,192" strokeWidth="0.9" opacity="0.18" />
        <path d="M-20,130 C24,118 58,138 96,162 C125,180 158,184 188,196" strokeWidth="0.85" opacity="0.14" />
        <path d="M-20,145 C18,136 48,152 82,174 C104,188 130,192 155,200" strokeWidth="0.8" opacity="0.1" />
      </g>
    </svg>
  );
}
