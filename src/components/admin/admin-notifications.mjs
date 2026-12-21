function fillTemplate(template, vars = {}) {
  return String(template || '').replace(/\{(\w+)\}/g, (_, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : ''
  );
}

const formatRupiah = (amount) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));

export function formatRelativeTime(isoString, copy, nowMs = Date.now()) {
  if (!isoString) return '';
  const ts = new Date(isoString).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60000));
  if (diffMin < 1) return copy.justNow;
  if (diffMin < 60) return fillTemplate(copy.minsAgo, { n: diffMin });
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return fillTemplate(copy.hoursAgo, { n: diffHours });
  return fillTemplate(copy.daysAgo, { n: Math.floor(diffHours / 24) });
}

function cleanStockCategory(cat, fallback) {
  if (!cat) return fallback;
  return String(cat).replace(/[_ ]*dine_in|[_ ]*takeaway|[_ ]*kios|[_ ]*pos/gi, '').trim() || fallback;
}

export function buildAdminNotifications({
  accounts = [],
  orders = [],
  stocks = [],
  copy = {},
  nowMs = Date.now(),
}) {
  const items = [];

  for (const acc of Array.isArray(accounts) ? accounts : []) {
    if (acc?.status !== 'pending') continue;
    const contact = acc.email || (acc.username ? `@${acc.username}` : '-');
    items.push({
      id: `account:pending:${acc.id}:${acc.status}`,
      priority: 1,
      kind: 'account',
      tone: 'amber',
      title: copy.pendingAccountTitle || 'Permintaan persetujuan akun',
      description: fillTemplate(copy.pendingAccountDesc, {
        name: acc.name || 'Staf',
        email: contact,
      }),
      meta: formatRelativeTime(acc.created_at || acc.createdAt, copy, nowMs),
      href: '/admin/accounts',
      timestamp: acc.created_at || acc.createdAt || null,
    });
  }

  for (const order of Array.isArray(orders) ? orders : []) {
    const status = String(order?.status || '').toUpperCase();
    if (status === 'COMPLETED' || status === 'CANCELLED') continue;

    const paymentStatus = String(order?.paymentStatus || '').toUpperCase();
    const isUnpaid = paymentStatus === 'PENDING';
    const isReady = status === 'READY';
    const tablePart = order?.tableNumber
      ? fillTemplate(copy.tableLabel, { table: order.tableNumber })
      : order?.source || 'Outlet';
    const customerPart = order?.customerName ? ` · ${order.customerName}` : '';
    const amountPart = Number(order?.totalAmount || 0) > 0 ? ` · ${formatRupiah(order.totalAmount)}` : '';

    const kind = isUnpaid ? 'payment' : isReady ? 'order_ready' : 'order_cooking';
    const title = isUnpaid
      ? copy.unpaidOrderTitle
      : isReady
      ? copy.readyOrderTitle
      : copy.cookingOrderTitle;
    const tone = isUnpaid ? 'rose' : isReady ? 'emerald' : 'blue';
    const priority = isUnpaid ? 2 : isReady ? 3 : 4;

    items.push({
      id: `order:${kind}:${order.id}:${status}:${paymentStatus}`,
      priority,
      kind,
      tone,
      title,
      description: `${order.ticketNumber || order.id} · ${tablePart}${customerPart}${amountPart}`,
      meta: formatRelativeTime(order.readyAt || order.createdAt, copy, nowMs),
      href: '/admin/orders',
      timestamp: order.readyAt || order.createdAt || null,
    });
  }

  for (const stock of Array.isArray(stocks) ? stocks : []) {
    if (!stock || stock.available) continue;
    items.push({
      id: `stock:out:${stock.id}`,
      priority: 5,
      kind: 'stock',
      tone: 'rose',
      title: copy.stockOutTitle || 'Stok menu habis',
      description: fillTemplate(copy.stockOutDesc, {
        name: stock.name || 'Menu',
        category: cleanStockCategory(stock.category, copy.uncategorized || 'Menu'),
      }),
      meta: '',
      href: '/admin/menu',
      timestamp: null,
    });
  }

  items.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return tb - ta;
  });

  return items;
}

export function countUnreadNotifications(items = [], readIds = []) {
  const seen = readIds instanceof Set ? readIds : new Set(Array.isArray(readIds) ? readIds : []);
  return (Array.isArray(items) ? items : []).filter((item) => !seen.has(item.id)).length;
}
