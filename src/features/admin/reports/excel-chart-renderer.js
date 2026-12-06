/**
 * High-DPI HTML5 Canvas chart renderer for Executive Business Report (.xlsx).
 * Produces crisp 2x Retina PNGs with exact aspect ratios to prevent distortion.
 */

function canvasToArrayBuffer(canvas) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(null);
        return;
      }
      blob.arrayBuffer().then(resolve).catch(() => resolve(null));
    }, 'image/png');
  });
}

function createHiDpiCanvas(width, height) {
  if (typeof document === 'undefined') return null;
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  return { canvas, ctx, width, height };
}

function formatCompactRp(val) {
  const n = Number(val || 0);
  if (n >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toFixed(1)}M`;
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toFixed(1)}Jt`;
  if (n >= 1_000) return `Rp${Math.round(n / 1_000)}Rb`;
  return `Rp${Math.round(n)}`;
}

export async function renderTrendAreaChartPng(trend = [], hasCompare = false) {
  // Aspect ratio ~ 540 x 240 matches J9:R18 (~430pt x 190pt)
  const setup = createHiDpiCanvas(540, 240);
  if (!setup) return null;
  const { canvas, ctx, width, height } = setup;

  const pad = { top: 18, right: 16, bottom: 34, left: 60 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  if (!Array.isArray(trend) || trend.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '12px Calibri, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Belum Tersedia', width / 2, height / 2);
    return canvasToArrayBuffer(canvas);
  }

  const values = trend.map((t) => Number(t.revenue ?? 0));
  const compValues = hasCompare ? trend.map((t) => Number(t.compareRevenue ?? 0)) : [];
  const maxVal = Math.max(1, ...values, ...compValues) * 1.12;

  // Thin gray gridlines + Y labels
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#475569';
  ctx.font = '11px Calibri, sans-serif';
  ctx.textAlign = 'right';
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const y = pad.top + (plotH * i) / ticks;
    const val = maxVal * (1 - i / ticks);
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
    ctx.fillText(formatCompactRp(val), pad.left - 8, y + 4);
  }

  const getX = (idx) =>
    trend.length === 1 ? pad.left + plotW / 2 : pad.left + (idx / (trend.length - 1)) * plotW;
  const getY = (v) => pad.top + plotH - (v / maxVal) * plotH;

  // Comparison line (dashed Royal Blue)
  if (hasCompare && compValues.length > 0) {
    ctx.save();
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    compValues.forEach((v, idx) => {
      const x = getX(idx);
      const y = getY(v);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();
  }

  // Light green area fill
  const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
  grad.addColorStop(0, 'rgba(5, 150, 105, 0.25)');
  grad.addColorStop(1, 'rgba(236, 253, 245, 0.04)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  values.forEach((v, idx) => {
    const x = getX(idx);
    const y = getY(v);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.lineTo(getX(values.length - 1), pad.top + plotH);
  ctx.lineTo(getX(0), pad.top + plotH);
  ctx.closePath();
  ctx.fill();

  // Deep Emerald main line (2.5pt)
  ctx.strokeStyle = '#047857';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  values.forEach((v, idx) => {
    const x = getX(idx);
    const y = getY(v);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Circular data points with crisp border
  if (values.length <= 24) {
    values.forEach((v, idx) => {
      const x = getX(idx);
      const y = getY(v);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#047857';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    });
  }

  // X-axis labels
  ctx.fillStyle = '#334155';
  ctx.font = '11px Calibri, sans-serif';
  ctx.textAlign = 'center';
  const step = Math.max(1, Math.ceil(trend.length / 7));
  trend.forEach((t, idx) => {
    if (idx % step === 0 || idx === trend.length - 1) {
      ctx.fillText(String(t.label || t.date || ''), getX(idx), height - 10);
    }
  });

  return canvasToArrayBuffer(canvas);
}

export async function renderPaymentDoughnutChartPng(payments = []) {
  // Exact 340 x 195 aspect ratio for crisp non-oval circle when placed with fixed pixel ext
  const setup = createHiDpiCanvas(340, 195);
  if (!setup) return null;
  const { canvas, ctx, height } = setup;

  const cash = payments.find((p) => String(p.method).toUpperCase() === 'CASH') || { amount: 0 };
  const qris = payments.find((p) => String(p.method).toUpperCase() === 'QRIS') || { amount: 0 };
  const total = Number(cash.amount || 0) + Number(qris.amount || 0);

  const cx = 92;
  const cy = height / 2;
  const outerR = 70;
  const innerR = 44;

  if (total <= 0) {
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = outerR - innerR;
    ctx.beginPath();
    ctx.arc(cx, cy, (outerR + innerR) / 2, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const cashAngle = (Number(cash.amount || 0) / total) * Math.PI * 2;
    const start = -Math.PI / 2;

    // QRIS slice (Royal Blue)
    ctx.fillStyle = '#2563EB';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, start + cashAngle, start + Math.PI * 2);
    ctx.arc(cx, cy, innerR, start + Math.PI * 2, start + cashAngle, true);
    ctx.closePath();
    ctx.fill();

    // Cash slice (Emerald Green)
    ctx.fillStyle = '#059669';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, start, start + cashAngle);
    ctx.arc(cx, cy, innerR, start + cashAngle, start, true);
    ctx.closePath();
    ctx.fill();
  }

  // Center total
  ctx.fillStyle = '#64748B';
  ctx.font = '10px Calibri, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Total Bayar', cx, cy - 5);
  ctx.fillStyle = '#1E293B';
  ctx.font = 'bold 12px Calibri, sans-serif';
  ctx.fillText(formatCompactRp(total), cx, cy + 12);

  // Legend on right
  const legendX = 182;
  const items = [
    {
      label: 'Cash',
      color: '#059669',
      amount: Number(cash.amount || 0),
      pct: total > 0 ? ((Number(cash.amount || 0) / total) * 100).toFixed(1) : '0.0',
    },
    {
      label: 'QRIS',
      color: '#2563EB',
      amount: Number(qris.amount || 0),
      pct: total > 0 ? ((Number(qris.amount || 0) / total) * 100).toFixed(1) : '0.0',
    },
  ];

  items.forEach((it, idx) => {
    const y = 62 + idx * 60;
    ctx.fillStyle = it.color;
    ctx.fillRect(legendX, y - 9, 12, 12);

    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 12px Calibri, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${it.label} (${it.pct}%)`, legendX + 18, y + 1);

    ctx.fillStyle = '#475569';
    ctx.font = '11px Calibri, sans-serif';
    ctx.fillText(`Rp${Number(it.amount).toLocaleString('id-ID')}`, legendX + 18, y + 19);
  });

  return canvasToArrayBuffer(canvas);
}

export async function renderOrderTypeBarChartPng(orderTypes = []) {
  const setup = createHiDpiCanvas(360, 115);
  if (!setup) return null;
  const { canvas, ctx, width } = setup;

  const total = orderTypes.reduce((acc, o) => acc + Number(o.count || 0), 0);
  const items = [
    {
      label: 'Dine In',
      color: '#059669',
      count: Number(orderTypes.find((o) => o.label === 'Dine In')?.count || 0),
    },
    {
      label: 'Takeaway',
      color: '#2563EB',
      count: Number(orderTypes.find((o) => o.label === 'Takeaway')?.count || 0),
    },
  ];

  items.forEach((it, idx) => {
    const y = 24 + idx * 46;
    const pct = total > 0 ? (it.count / total) * 100 : 0;

    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 11px Calibri, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(it.label, 10, y);

    ctx.fillStyle = '#475569';
    ctx.font = '11px Calibri, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${it.count} transaksi (${pct.toFixed(1)}%)`, width - 10, y);

    const barY = y + 8;
    const barW = width - 20;
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(10, barY, barW, 12);

    const fillW = Math.max(pct > 0 ? 6 : 0, (barW * pct) / 100);
    if (fillW > 0) {
      ctx.fillStyle = it.color;
      ctx.fillRect(10, barY, fillW, 12);
    }
  });

  return canvasToArrayBuffer(canvas);
}

/* ============================================================================
 * TRANSAKSI CHARTS (Solid Color, Clean Modern Analytics, 2x Retina)
 * ============================================================================ */
function drawTopRoundedBar(ctx, x, y, w, h, r = 4) {
  if (h <= 0 || w <= 0) return;
  const rad = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
}

export async function renderTxGroupedBarChartPng(trend = []) {
  const setup = createHiDpiCanvas(560, 245);
  if (!setup) return null;
  const { canvas, ctx, width, height } = setup;

  if (!Array.isArray(trend) || trend.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '12px Calibri, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Belum Tersedia', width / 2, height / 2);
    return canvasToArrayBuffer(canvas);
  }

  const pad = { top: 28, right: 16, bottom: 32, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  // Legend
  const legend = [
    { label: 'Berhasil', color: '#10B981' },
    { label: 'Dalam Proses', color: '#3B82F6' },
    { label: 'Dibatalkan', color: '#EF4444' },
  ];
  let lx = pad.left;
  ctx.font = 'bold 10px Calibri, sans-serif';
  ctx.textAlign = 'left';
  legend.forEach((lg) => {
    ctx.fillStyle = lg.color;
    ctx.fillRect(lx, 9, 10, 10);
    ctx.fillStyle = '#334155';
    ctx.fillText(lg.label, lx + 14, 17);
    lx += ctx.measureText(lg.label).width + 30;
  });

  const maxVal = Math.max(
    4,
    ...trend.map((d) => Math.max(Number(d.completed || 0), Number(d.inProcess || 0), Number(d.cancelled || 0)))
  ) * 1.15;

  // Horizontal gridlines
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const y = pad.top + plotH * (1 - t);
    ctx.strokeStyle = i === 0 ? '#CBD5E1' : '#E2E8F0';
    ctx.lineWidth = i === 0 ? 1.2 : 0.8;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '9.5px Calibri, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(maxVal * t)), pad.left - 6, y + 3);
  }

  const xStep = plotW / trend.length;
  const intraGap = xStep > 28 ? 2.5 : 1.2;
  const maxGroupW = Math.min(44, xStep * 0.72);
  const bw = Math.max(2.5, Math.min(13, (maxGroupW - intraGap * 2) / 3));
  const gw = 3 * bw + 2 * intraGap;
  const baseY = pad.top + plotH;

  trend.forEach((d, i) => {
    const cx = pad.left + (i + 0.5) * xStep;
    const startX = cx - gw / 2;
    const vals = [
      { v: Number(d.completed || 0), color: '#10B981' },
      { v: Number(d.inProcess || 0), color: '#3B82F6' },
      { v: Number(d.cancelled || 0), color: '#EF4444' },
    ];
    vals.forEach((s, j) => {
      const bh = s.v <= 0 ? 0 : (s.v / maxVal) * plotH;
      if (bh > 0) {
        ctx.fillStyle = s.color;
        drawTopRoundedBar(ctx, startX + j * (bw + intraGap), baseY - bh, bw, bh, 3.5);
      }
    });
  });

  const stride = Math.max(1, Math.ceil(trend.length / 10));
  ctx.fillStyle = '#64748B';
  ctx.font = '9.5px Calibri, sans-serif';
  ctx.textAlign = 'center';
  trend.forEach((d, i) => {
    if (i % stride !== 0 && i !== trend.length - 1) return;
    ctx.fillText(String(d.label || ''), pad.left + (i + 0.5) * xStep, height - 10);
  });

  return canvasToArrayBuffer(canvas);
}

export async function renderTxDonutChartPng(title, items = [], centerLabel = '', centerValue = '') {
  const setup = createHiDpiCanvas(360, 210);
  if (!setup) return null;
  const { canvas, ctx, width, height } = setup;

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 11.5px Calibri, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, 12, 18);

  const total = items.reduce((acc, it) => acc + Number(it.count || 0), 0);
  const cx = 86;
  const cy = 116;
  const r = 56;
  const lw = 20;

  if (total <= 0) {
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    let angle = -Math.PI / 2;
    items.forEach((it) => {
      const val = Number(it.count || 0);
      if (val <= 0) return;
      const slice = (val / total) * Math.PI * 2;
      ctx.strokeStyle = it.color || '#3B82F6';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(cx, cy, r, angle, angle + slice);
      ctx.stroke();
      angle += slice;
    });
  }

  ctx.fillStyle = '#64748B';
  ctx.font = '9px Calibri, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(centerLabel, cx, cy - 4);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 14px Calibri, sans-serif';
  ctx.fillText(centerValue, cx, cy + 13);

  // Legend on right
  let ly = 64;
  items.forEach((it) => {
    ctx.fillStyle = it.color || '#3B82F6';
    ctx.fillRect(172, ly - 8, 9, 9);
    ctx.fillStyle = '#334155';
    ctx.font = '10px Calibri, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(it.label || ''), 187, ly);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 10px Calibri, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${Number(it.count || 0)} (${Number(it.pct || 0).toFixed(1)}%)`, width - 12, ly);
    ly += 26;
  });

  return canvasToArrayBuffer(canvas);
}

export async function renderTxCancelBarChartPng(trend = []) {
  const setup = createHiDpiCanvas(420, 195);
  if (!setup) return null;
  const { canvas, ctx, width, height } = setup;

  const pad = { top: 24, right: 14, bottom: 28, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 11px Calibri, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Tren Pembatalan (Solid Red #EF4444)', pad.left, 15);

  if (!Array.isArray(trend) || trend.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '11px Calibri, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Belum Tersedia', width / 2, height / 2);
    return canvasToArrayBuffer(canvas);
  }

  const maxVal = Math.max(2, ...trend.map((d) => Number(d.count || 0))) * 1.15;
  for (let i = 0; i <= 3; i++) {
    const t = i / 3;
    const y = pad.top + plotH * (1 - t);
    ctx.strokeStyle = i === 0 ? '#CBD5E1' : '#FEE2E2';
    ctx.lineWidth = i === 0 ? 1.1 : 0.8;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '9px Calibri, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(maxVal * t)), pad.left - 5, y + 3);
  }

  const xStep = plotW / trend.length;
  const bw = Math.max(4, Math.min(20, xStep * 0.54));
  const baseY = pad.top + plotH;

  ctx.fillStyle = '#EF4444';
  trend.forEach((d, i) => {
    const cnt = Number(d.count || 0);
    const bh = cnt <= 0 ? 0 : (cnt / maxVal) * plotH;
    if (bh > 0) {
      drawTopRoundedBar(ctx, pad.left + (i + 0.5) * xStep - bw / 2, baseY - bh, bw, bh, 3.5);
    }
  });

  const stride = Math.max(1, Math.ceil(trend.length / 8));
  ctx.fillStyle = '#64748B';
  ctx.font = '9px Calibri, sans-serif';
  ctx.textAlign = 'center';
  trend.forEach((d, i) => {
    if (i % stride !== 0 && i !== trend.length - 1) return;
    ctx.fillText(String(d.label || ''), pad.left + (i + 0.5) * xStep, height - 9);
  });

  return canvasToArrayBuffer(canvas);
}

export async function renderTxCancelReasonsBarPng(reasons = []) {
  const setup = createHiDpiCanvas(420, 195);
  if (!setup) return null;
  const { canvas, ctx, width, height } = setup;

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 11px Calibri, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Distribusi Alasan Pembatalan', 12, 16);

  if (!Array.isArray(reasons) || reasons.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '11px Calibri, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Tidak ada pesanan dibatalkan pada filter ini', width / 2, height / 2);
    return canvasToArrayBuffer(canvas);
  }

  const top = reasons.slice(0, 5);
  let y = 38;
  top.forEach((r) => {
    const pct = Number(r.pct || 0);
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 9.5px Calibri, sans-serif';
    ctx.textAlign = 'left';
    const label = String(r.reason || 'Tidak Tercatat');
    ctx.fillText(label.length > 42 ? label.slice(0, 40) + '..' : label, 12, y);

    ctx.fillStyle = '#EF4444';
    ctx.textAlign = 'right';
    ctx.fillText(`${r.count} (${pct.toFixed(1)}%)`, width - 12, y);

    ctx.fillStyle = '#FEE2E2';
    ctx.fillRect(12, y + 5, width - 24, 9);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(12, y + 5, Math.max(pct > 0 ? 4 : 0, ((width - 24) * pct) / 100), 9);
    y += 31;
  });

  return canvasToArrayBuffer(canvas);
}

/* ============================================================================
 * DASHBOARD CHARTS (Solid Color, 2x Retina)
 * ============================================================================ */
export async function renderDashboardHourlyBarPng(points = []) {
  const setup = createHiDpiCanvas(540, 225);
  if (!setup) return null;
  const { canvas, ctx, width, height } = setup;

  const pad = { top: 24, right: 16, bottom: 28, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 11px Calibri, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Pendapatan per Jam Hari Ini (WIB)', pad.left, 15);

  if (!Array.isArray(points) || points.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '11px Calibri, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Belum Tersedia', width / 2, height / 2);
    return canvasToArrayBuffer(canvas);
  }

  const maxVal = Math.max(10000, ...points.map((p) => Number(p.revenue || 0))) * 1.15;
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const y = pad.top + plotH * (1 - t);
    ctx.strokeStyle = i === 0 ? '#CBD5E1' : '#E2E8F0';
    ctx.lineWidth = i === 0 ? 1.1 : 0.8;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '9px Calibri, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(formatCompactRp(maxVal * t), pad.left - 6, y + 3);
  }

  const xStep = plotW / points.length;
  const bw = Math.max(5, Math.min(26, xStep * 0.56));
  const baseY = pad.top + plotH;

  ctx.fillStyle = '#10B981';
  points.forEach((p, i) => {
    const v = Number(p.revenue || 0);
    const bh = v <= 0 ? 0 : (v / maxVal) * plotH;
    if (bh > 0) {
      drawTopRoundedBar(ctx, pad.left + (i + 0.5) * xStep - bw / 2, baseY - bh, bw, bh, 4);
    }
  });

  const stride = Math.max(1, Math.ceil(points.length / 10));
  ctx.fillStyle = '#64748B';
  ctx.font = '9px Calibri, sans-serif';
  ctx.textAlign = 'center';
  points.forEach((p, i) => {
    if (i % stride !== 0 && i !== points.length - 1) return;
    ctx.fillText(String(p.label || ''), pad.left + (i + 0.5) * xStep, height - 9);
  });

  return canvasToArrayBuffer(canvas);
}

export async function renderDashboardTopMenusBarPng(items = []) {
  const setup = createHiDpiCanvas(420, 200);
  if (!setup) return null;
  const { canvas, ctx, width, height } = setup;

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 11px Calibri, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Top 5 Menu Terlaris Hari Ini', 12, 16);

  if (!Array.isArray(items) || items.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '11px Calibri, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Belum ada penjualan menu hari ini', width / 2, height / 2);
    return canvasToArrayBuffer(canvas);
  }

  const top = items.slice(0, 5);
  const maxQty = Math.max(1, ...top.map((m) => Number(m.quantitySold || 0)));
  let y = 38;
  top.forEach((m, idx) => {
    const qty = Number(m.quantitySold || 0);
    const pct = (qty / maxQty) * 100;
    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 9.5px Calibri, sans-serif';
    ctx.textAlign = 'left';
    const label = `${idx + 1}. ${String(m.name || '')}`;
    ctx.fillText(label.length > 34 ? label.slice(0, 32) + '..' : label, 12, y);

    ctx.fillStyle = '#059669';
    ctx.textAlign = 'right';
    ctx.fillText(`${qty} terjual`, width - 12, y);

    ctx.fillStyle = '#ECFDF5';
    ctx.fillRect(12, y + 5, width - 24, 9);
    ctx.fillStyle = '#10B981';
    ctx.fillRect(12, y + 5, Math.max(qty > 0 ? 4 : 0, ((width - 24) * pct) / 100), 9);
    y += 32;
  });

  return canvasToArrayBuffer(canvas);
}

export async function renderDashboardTargetDonutPng(pct = 0, configured = true) {
  const setup = createHiDpiCanvas(320, 195);
  if (!setup) return null;
  const { canvas, ctx, width } = setup;

  const actualPct = Math.max(0, Number(pct || 0));
  const capped = Math.min(100, actualPct);
  const reached = actualPct >= 100;
  const fillCol = !configured ? '#CBD5E1' : reached ? '#10B981' : '#D97706';

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 11px Calibri, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Pencapaian Target Harian', width / 2, 18);

  const cx = width / 2;
  const cy = 112;
  const r = 62;
  const lw = 22;

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  if (configured && capped > 0) {
    const start = -Math.PI / 2;
    const sweep = (capped / 100) * Math.PI * 2;
    ctx.strokeStyle = fillCol;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, start + sweep);
    ctx.stroke();
  }

  ctx.fillStyle = configured ? fillCol : '#64748B';
  ctx.font = 'bold 20px Calibri, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(configured ? `${actualPct.toFixed(1)}%` : '—', cx, cy + 5);

  ctx.fillStyle = '#64748B';
  ctx.font = '9.5px Calibri, sans-serif';
  ctx.fillText(
    !configured ? 'Target Belum Diatur' : reached ? 'Target Tercapai' : 'Menuju Target',
    cx,
    cy + 21
  );

  return canvasToArrayBuffer(canvas);
}

export async function renderDashboardHourlyMultiPng(points = []) {
  const setup = createHiDpiCanvas(540, 215);
  if (!setup) return null;
  const { canvas, ctx, width, height } = setup;

  const pad = { top: 28, right: 16, bottom: 28, left: 40 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 11px Calibri, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Volume Order & Produk Terjual per Jam (WIB)', pad.left, 15);

  // Legend
  ctx.fillStyle = '#3B82F6';
  ctx.fillRect(width - 175, 7, 9, 9);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 9.5px Calibri, sans-serif';
  ctx.fillText('Order', width - 162, 15);
  ctx.fillStyle = '#10B981';
  ctx.fillRect(width - 110, 7, 9, 9);
  ctx.fillStyle = '#334155';
  ctx.fillText('Produk', width - 97, 15);

  if (!Array.isArray(points) || points.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '11px Calibri, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Belum Tersedia', width / 2, height / 2);
    return canvasToArrayBuffer(canvas);
  }

  const maxVal = Math.max(4, ...points.map((p) => Math.max(Number(p.orders || 0), Number(p.items || 0)))) * 1.15;
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const y = pad.top + plotH * (1 - t);
    ctx.strokeStyle = i === 0 ? '#CBD5E1' : '#E2E8F0';
    ctx.lineWidth = i === 0 ? 1.1 : 0.8;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '9px Calibri, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(maxVal * t)), pad.left - 5, y + 3);
  }

  const xStep = plotW / points.length;
  const intra = 2;
  const bw = Math.max(3, Math.min(14, (xStep * 0.65 - intra) / 2));
  const baseY = pad.top + plotH;

  points.forEach((p, i) => {
    const cx = pad.left + (i + 0.5) * xStep;
    const hOrd = Number(p.orders || 0) <= 0 ? 0 : (Number(p.orders) / maxVal) * plotH;
    const hItm = Number(p.items || 0) <= 0 ? 0 : (Number(p.items) / maxVal) * plotH;
    if (hOrd > 0) {
      ctx.fillStyle = '#3B82F6';
      drawTopRoundedBar(ctx, cx - bw - intra / 2, baseY - hOrd, bw, hOrd, 3);
    }
    if (hItm > 0) {
      ctx.fillStyle = '#10B981';
      drawTopRoundedBar(ctx, cx + intra / 2, baseY - hItm, bw, hItm, 3);
    }
  });

  const stride = Math.max(1, Math.ceil(points.length / 10));
  ctx.fillStyle = '#64748B';
  ctx.font = '9px Calibri, sans-serif';
  ctx.textAlign = 'center';
  points.forEach((p, i) => {
    if (i % stride !== 0 && i !== points.length - 1) return;
    ctx.fillText(String(p.label || ''), pad.left + (i + 0.5) * xStep, height - 9);
  });

  return canvasToArrayBuffer(canvas);
}
