"use client";

export function CustomerWavesSvg() {
  return (
    <svg
      viewBox="0 0 360 180"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-60 mix-blend-screen"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="waveGlow" cx="80%" cy="25%" r="68%">
          <stop offset="0%" stopColor="#F0ABFC" stopOpacity="0.4" />
          <stop offset="55%" stopColor="#A855F7" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#3B0764" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="waveFill1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E9D5FF" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#9333EA" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <rect width="360" height="180" fill="url(#waveGlow)" />
      <path d="M120,180 C165,115 225,135 280,75 C315,38 340,25 360,18 L360,180 Z" fill="url(#waveFill1)" />
      <g fill="none" stroke="#F3E8FF" strokeLinecap="round">
        <path d="M140,-10 C190,45 240,10 295,62 C328,94 348,80 370,64" strokeWidth="1" opacity="0.26" />
        <path d="M155,-12 C202,42 248,14 300,66 C332,96 352,84 372,70" strokeWidth="0.85" opacity="0.22" />
        <path d="M170,-14 C214,38 256,18 305,70 C336,98 355,88 374,76" strokeWidth="0.75" opacity="0.18" />
        <path d="M185,-16 C226,34 264,22 310,74 C340,100 358,92 376,82" strokeWidth="0.65" opacity="0.14" />
        <path d="M-10,140 C65,98 135,152 215,112 C275,82 320,98 370,58" strokeWidth="1" opacity="0.2" />
      </g>
    </svg>
  );
}
