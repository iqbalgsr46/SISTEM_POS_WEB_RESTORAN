import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildAdminNotifications,
  countUnreadNotifications,
  formatRelativeTime,
} from '../src/components/admin/admin-notifications.mjs';

const copy = {
  justNow: 'Baru saja',
  minsAgo: '{n} mnt lalu',
  hoursAgo: '{n} jam lalu',
  daysAgo: '{n} hari lalu',
  pendingAccountTitle: 'Permintaan persetujuan akun',
  pendingAccountDesc: '{name} ({email}) menunggu persetujuan admin.',
  unpaidOrderTitle: 'Pembayaran pesanan tertunda',
  readyOrderTitle: 'Pesanan siap disajikan',
  cookingOrderTitle: 'Pesanan aktif diproses',
  tableLabel: 'Meja {table}',
  stockOutTitle: 'Stok menu habis',
  stockOutDesc: '{name} ({category}) sedang tidak tersedia.',
  uncategorized: 'Tanpa kategori',
};

test('buildAdminNotifications prioritizes pending accounts, unpaid/ready orders, and out-of-stock menus', () => {
  const now = Date.UTC(2026, 11, 21, 12, 0, 0);
  const items = buildAdminNotifications({
    accounts: [
      { id: 1, name: 'Tubagus', email: 'admin@test.id', status: 'approved' },
      { id: 2, name: 'Sopian', email: 'sopian@test.id', status: 'pending', created_at: '2026-12-21T11:55:00.000Z' },
    ],
    orders: [
      { id: 'ORD-1', ticketNumber: 'T-001', status: 'COOKING', paymentStatus: 'PAID', source: 'Takeaway', customerName: 'Budi', totalAmount: 25000, createdAt: '2026-12-21T11:58:00.000Z' },
      { id: 'ORD-2', ticketNumber: 'T-002', status: 'COOKING', paymentStatus: 'PENDING', source: 'Dine-In', tableNumber: 4, customerName: 'Ani', totalAmount: 50000, createdAt: '2026-12-21T11:57:00.000Z' },
      { id: 'ORD-3', ticketNumber: 'T-003', status: 'READY', paymentStatus: 'PAID', source: 'Dine-In', tableNumber: 2, customerName: 'Candra', totalAmount: 30000, readyAt: '2026-12-21T11:59:00.000Z' },
      { id: 'ORD-4', ticketNumber: 'T-004', status: 'COMPLETED', paymentStatus: 'PAID', source: 'Takeaway', totalAmount: 15000, createdAt: '2026-12-21T10:00:00.000Z' },
      { id: 'ORD-5', ticketNumber: 'T-005', status: 'CANCELLED', paymentStatus: 'PENDING', source: 'Takeaway', totalAmount: 15000, createdAt: '2026-12-21T10:00:00.000Z' },
    ],
    stocks: [
      { id: 'stk-1', name: 'Mie Pedas', category: 'Makanan', available: true },
      { id: 'stk-2', name: 'Es Teh', category: 'Minuman_takeaway', available: false },
    ],
    copy,
    nowMs: now,
  });

  assert.deepEqual(
    items.map((item) => [item.kind, item.href]),
    [
      ['account', '/admin/accounts'],
      ['payment', '/admin/orders'],
      ['order_ready', '/admin/orders'],
      ['order_cooking', '/admin/orders'],
      ['stock', '/admin/menu'],
    ]
  );
  assert.equal(items[0].meta, '5 mnt lalu');
  assert.match(items[1].description, /T-002 · Meja 4 · Ani/);
  assert.match(items[4].description, /Es Teh \(Minuman\)/);
  assert.equal(countUnreadNotifications(items, [items[0].id]), 4);
  assert.equal(formatRelativeTime('2026-12-21T11:59:45.000Z', copy, now), 'Baru saja');
});

test('admin notifications menu supports keyboard Escape, outside dismiss, bilingual copy, and no emoji', () => {
  const menu = readFileSync(new URL('../src/components/admin/admin-notifications-menu.jsx', import.meta.url), 'utf8');
  const lang = readFileSync(new URL('../src/components/admin/admin-language.jsx', import.meta.url), 'utf8');
  assert.match(menu, /event\.key === 'Escape'/);
  assert.match(menu, /pointerdown/);
  assert.match(menu, /aria-expanded=\{open\}/);
  assert.doesNotMatch(menu, /\p{Extended_Pictographic}/u);
  assert.match(lang, /panelTitle:\s*"Pusat Notifikasi"/);
  assert.match(lang, /panelTitle:\s*"Notifications"/);
});
