"use client";

import React, { useEffect, useState } from "react";

const DATE_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const TIME_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function formatJakartaTime(date) {
  return `${TIME_FORMATTER.format(date).replace(/:/g, ".")} WIB`;
}

function formatJakartaClock(date) {
  const datePart = DATE_FORMATTER.format(date);
  return `${datePart} • ${formatJakartaTime(date)}`;
}

/**
 * Isolated real-time Asia/Jakarta clock so ticking every second
 * never triggers re-renders on the parent POS page.
 */
const PosLiveClock = React.memo(function PosLiveClock({
  className = "",
  mode = "full",
}) {
  const [label, setLabel] = useState("");

  useEffect(() => {
    const formatter = mode === "time" ? formatJakartaTime : formatJakartaClock;
    const tick = () => setLabel(formatter(new Date()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [mode]);

  if (mode === "time") {
    return (
      <span className={`tabular-nums ${className}`} aria-live="off">
        {label || "--.--.-- WIB"}
      </span>
    );
  }

  return (
    <p className={`tabular-nums ${className}`} aria-live="off">
      {label || "Asia/Jakarta • --.--.-- WIB"}
    </p>
  );
});

export default PosLiveClock;
