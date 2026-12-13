<?php

namespace App\Services;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ReportAnalyticsService
{
    private const TABS = [
        'ringkasan',
        'penjualan',
        'transaksi',
        'menu',
        'pembayaran',
        'meja',
        'pelayanan',
        'pelanggan',
    ];

    private const PRESETS = [
        'today',
        'yesterday',
        'last_7_days',
        'last_30_days',
        'this_week',
        'last_week',
        'this_month',
        'last_month',
        'this_year',
        'custom',
    ];

    private const CATEGORY_MAP = [
        'makanan' => ['mie', 'makanan'],
        'minuman' => ['minuman', 'beverages'],
        'cemilan' => ['camilan', 'snack', 'cemilan'],
        'combat' => ['combat', 'kombo'],
    ];

    public function handle(Request $request): array
    {
        $nowJakarta = CarbonImmutable::now('Asia/Jakarta');
        $todayStr = $nowJakarta->format('Y-m-d');

        $validated = $request->validate([
            'tab' => ['sometimes', Rule::in(self::TABS)],
            'preset' => ['sometimes', Rule::in(self::PRESETS)],
            'start' => ['sometimes', 'date_format:Y-m-d'],
            'end' => ['sometimes', 'date_format:Y-m-d'],
            'compare' => ['sometimes', Rule::in(['none', 'previous', 'last_year', 'custom'])],
            'compare_start' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'compare_end' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'order_type' => ['sometimes', Rule::in(['ALL', 'DINE_IN', 'TAKEAWAY'])],
            'payment_method' => ['sometimes', Rule::in(['ALL', 'CASH', 'QRIS'])],
            'status' => ['sometimes', Rule::in(['ALL', ...array_column(OrderStatus::cases(), 'value')])],
            'payment_status' => ['sometimes', Rule::in(['ALL', 'PAID', 'PENDING'])],
            'category' => ['sometimes', 'string', 'max:40'],
            'table_number' => ['sometimes', 'string', 'max:10'],
            'cashier' => ['sometimes', 'nullable', 'string', 'max:60'],
            'sla_status' => ['sometimes', Rule::in(['ALL', 'ON_TIME', 'LATE'])],
            'search' => ['sometimes', 'nullable', 'string', 'max:80'],
            'sort_by' => ['sometimes', 'string', 'max:40'],
            'sort_dir' => ['sometimes', Rule::in(['asc', 'desc'])],
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'export' => ['sometimes', 'boolean'],
            'mode' => ['sometimes', Rule::in(['production', 'simulation'])],
        ]);

        $tab = $validated['tab'] ?? 'ringkasan';
        $preset = $validated['preset'] ?? 'this_month';
        $isLocal = app()->environment('local');
        $isSimulation = $isLocal && (($validated['mode'] ?? 'production') === 'simulation');

        [$startJakarta, $endJakarta] = $this->resolveDateRange(
            $preset,
            $validated['start'] ?? $todayStr,
            $validated['end'] ?? $todayStr,
            $nowJakarta
        );

        if ($startJakarta->greaterThan($endJakarta)) {
            throw ValidationException::withMessages(['start' => 'Tanggal mulai tidak boleh lebih besar dari tanggal selesai.']);
        }
        if ($startJakarta->diffInDays($endJakarta) > 732) {
            throw ValidationException::withMessages(['end' => 'Rentang tanggal laporan maksimal 732 hari (2 tahun).']);
        }

        $compareMode = $validated['compare'] ?? 'none';
        [$compStartJakarta, $compEndJakarta] = $this->resolveCompareRange(
            $compareMode,
            $preset,
            $startJakarta,
            $endJakarta,
            $validated['compare_start'] ?? null,
            $validated['compare_end'] ?? null
        );
        $hasCompare = $compStartJakarta !== null && $compEndJakarta !== null;

        $filters = [
            'orderType' => $validated['order_type'] ?? 'ALL',
            'paymentMethod' => $validated['payment_method'] ?? 'ALL',
            'status' => $validated['status'] ?? 'ALL',
            'paymentStatus' => $validated['payment_status'] ?? 'ALL',
            'category' => $validated['category'] ?? 'ALL',
            'tableNumber' => $validated['table_number'] ?? 'ALL',
            'cashier' => trim((string) ($validated['cashier'] ?? '')),
            'slaStatus' => $validated['sla_status'] ?? 'ALL',
            'search' => trim((string) ($validated['search'] ?? '')),
            'sortBy' => $validated['sort_by'] ?? '',
            'sortDir' => $validated['sort_dir'] ?? 'desc',
            'page' => (int) ($validated['page'] ?? 1),
            'perPage' => (int) ($validated['per_page'] ?? 15),
            'export' => (bool) ($validated['export'] ?? false),
        ];

        $startUtc = $startJakarta->utc();
        $endUtc = $endJakarta->addDay()->utc();
        $compStartUtc = $hasCompare ? $compStartJakarta->utc() : null;
        $compEndUtc = $hasCompare ? $compEndJakarta->addDay()->utc() : null;

        $meta = [
            'tab' => $tab,
            'mode' => $isSimulation ? 'simulation' : 'production',
            'isLocal' => $isLocal,
            'updatedAt' => $nowJakarta->toISOString(),
            'cashierOptions' => $this->getCashierOptions($startUtc, $endUtc, $isSimulation),
            'tableOptions' => DB::table('restaurant_tables')->whereNull('deleted_at')->orderBy('number')->pluck('number')->all(),
        ];

        $daysSpan = max(1, (int) $startJakarta->diffInDays($endJakarta) + 1);
        $granularity = $daysSpan === 1 ? 'hourly' : ($daysSpan <= 31 ? 'daily' : ($daysSpan <= 90 ? 'weekly' : 'monthly'));

        $period = [
            'preset' => $preset,
            'granularity' => $granularity,
            'start' => $startJakarta->format('Y-m-d'),
            'end' => $endJakarta->format('Y-m-d'),
            'compareMode' => $compareMode,
            'compareStart' => $compStartJakarta?->format('Y-m-d'),
            'compareEnd' => $compEndJakarta?->format('Y-m-d'),
            'timezone' => 'Asia/Jakarta',
        ];

        $payload = match ($tab) {
            'ringkasan' => $this->buildSummaryTab($startUtc, $endUtc, $compStartUtc, $compEndUtc, $startJakarta, $endJakarta, $isSimulation, $filters),
            'penjualan' => $this->buildSalesTab($startUtc, $endUtc, $compStartUtc, $compEndUtc, $startJakarta, $endJakarta, $isSimulation, $filters),
            'transaksi' => $this->buildTransactionsTab($startUtc, $endUtc, $compStartUtc, $compEndUtc, $startJakarta, $endJakarta, $isSimulation, $filters),
            'menu' => $this->buildMenuTab($startUtc, $endUtc, $isSimulation, $filters),
            'pembayaran' => $this->buildPaymentsTab($startUtc, $endUtc, $startJakarta, $endJakarta, $isSimulation, $filters),
            'meja' => $this->buildTablesTab($startUtc, $endUtc, $isSimulation, $filters),
            'pelayanan' => $this->buildServiceTab($startUtc, $endUtc, $compStartUtc, $compEndUtc, $startJakarta, $endJakarta, $isSimulation, $filters),
            'pelanggan' => $this->buildCustomersTab($startUtc, $endUtc, $startJakarta, $endJakarta, $isSimulation, $filters),
        };

        return [
            'meta' => $meta,
            'period' => $period,
            'filters' => $filters,
            'data' => $payload,
        ];
    }

    private function resolveDateRange(string $preset, string $start, string $end, CarbonImmutable $now): array
    {
        return match ($preset) {
            'today' => [$now->startOfDay(), $now->startOfDay()],
            'yesterday' => [$now->subDay()->startOfDay(), $now->subDay()->startOfDay()],
            'last_7_days' => [$now->subDays(6)->startOfDay(), $now->startOfDay()],
            'last_30_days' => [$now->subDays(29)->startOfDay(), $now->startOfDay()],
            'this_week' => [$now->startOfWeek(CarbonImmutable::MONDAY), $now->startOfDay()],
            'last_week' => [
                $now->subWeek()->startOfWeek(CarbonImmutable::MONDAY),
                $now->subWeek()->endOfWeek(CarbonImmutable::SUNDAY)->startOfDay(),
            ],
            'this_month' => [$now->startOfMonth(), $now->startOfDay()],
            'last_month' => [$now->subMonth()->startOfMonth(), $now->subMonth()->endOfMonth()->startOfDay()],
            'this_year' => [$now->startOfYear(), $now->startOfDay()],
            default => [
                CarbonImmutable::createFromFormat('!Y-m-d', $start, 'Asia/Jakarta'),
                CarbonImmutable::createFromFormat('!Y-m-d', $end, 'Asia/Jakarta'),
            ],
        };
    }

    private function resolveCompareRange(
        string $compareMode,
        string $preset,
        CarbonImmutable $start,
        CarbonImmutable $end,
        ?string $compStart,
        ?string $compEnd
    ): array {
        if ($compareMode === 'none') {
            return [null, null];
        }
        if ($compareMode === 'last_year') {
            return [$start->subYear(), $end->subYear()];
        }
        if ($compareMode === 'custom' && $compStart && $compEnd) {
            $cs = CarbonImmutable::createFromFormat('!Y-m-d', $compStart, 'Asia/Jakarta');
            $ce = CarbonImmutable::createFromFormat('!Y-m-d', $compEnd, 'Asia/Jakarta');
            if ($cs->lessThanOrEqualTo($ce)) {
                return [$cs, $ce];
            }
        }
        // Fair equivalent period comparison for partial month/year
        if ($preset === 'this_month') {
            $prevStart = $start->subMonth()->startOfMonth();
            $dayOffset = $start->diffInDays($end);
            $prevEnd = $prevStart->addDays($dayOffset)->min($prevStart->endOfMonth()->startOfDay());
            return [$prevStart, $prevEnd];
        }
        if ($preset === 'this_year') {
            $prevStart = $start->subYear()->startOfYear();
            $dayOffset = $start->diffInDays($end);
            $prevEnd = $prevStart->addDays($dayOffset)->min($prevStart->endOfYear()->startOfDay());
            return [$prevStart, $prevEnd];
        }
        $days = max(1, (int) $start->diffInDays($end) + 1);
        return [$start->subDays($days), $start->subDay()];
    }

    private function baseOrders(CarbonImmutable $startUtc, CarbonImmutable $endUtc, bool $isSimulation, array $filters = []): Builder
    {
        $q = DB::table('orders')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $w) {
                $w->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc);

        if (($filters['orderType'] ?? 'ALL') === 'DINE_IN') {
            $q->where('orders.source', OrderSource::DineIn->value);
        } elseif (($filters['orderType'] ?? 'ALL') === 'TAKEAWAY') {
            $q->where('orders.source', '!=', OrderSource::DineIn->value);
        }

        if (($filters['paymentMethod'] ?? 'ALL') !== 'ALL') {
            $q->whereRaw('UPPER(orders.payment_method) = ?', [strtoupper($filters['paymentMethod'])]);
        }

        if (($filters['status'] ?? 'ALL') !== 'ALL') {
            $q->where('orders.status', $filters['status']);
        }

        if (($filters['paymentStatus'] ?? 'ALL') !== 'ALL') {
            $q->whereRaw('UPPER(orders.payment_status) = ?', [strtoupper($filters['paymentStatus'])]);
        }

        if (($filters['cashier'] ?? '') !== '') {
            $q->where('orders.CreatedBy', $filters['cashier']);
        }

        if (($filters['tableNumber'] ?? 'ALL') !== 'ALL') {
            $q->whereExists(function (Builder $sub) use ($filters) {
                $sub->selectRaw('1')
                    ->from('restaurant_tables')
                    ->whereColumn('restaurant_tables.id', 'orders.restaurant_table_id')
                    ->where('restaurant_tables.number', $filters['tableNumber']);
            });
        }

        return $q;
    }

    private function paidOrders(CarbonImmutable $startUtc, CarbonImmutable $endUtc, bool $isSimulation, array $filters = []): Builder
    {
        return $this->baseOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value);
    }

    private function dateExpr(string $col = 'orders.created_at'): string
    {
        return DB::connection()->getDriverName() === 'sqlite'
            ? "date({$col}, '+7 hours')"
            : "DATE(DATE_ADD({$col}, INTERVAL 7 HOUR))";
    }

    private function hourExpr(string $col = 'orders.created_at'): string
    {
        return DB::connection()->getDriverName() === 'sqlite'
            ? "CAST(strftime('%H', datetime({$col}, '+7 hours')) AS INTEGER)"
            : "HOUR(DATE_ADD({$col}, INTERVAL 7 HOUR))";
    }

    private function deltaPct(float|int $cur, float|int $prev, bool $hasCompare): ?float
    {
        if (! $hasCompare) {
            return null;
        }
        if ($prev <= 0) {
            return $cur > 0 ? 100.0 : 0.0;
        }
        return round((($cur - $prev) / $prev) * 100, 1);
    }

    private function getCashierOptions(CarbonImmutable $startUtc, CarbonImmutable $endUtc, bool $isSimulation): array
    {
        return DB::table('orders')
            ->where('is_simulation', $isSimulation)
            ->where('created_at', '>=', $startUtc)
            ->where('created_at', '<', $endUtc)
            ->whereNotNull('CreatedBy')
            ->where('CreatedBy', '!=', '')
            ->distinct()
            ->orderBy('CreatedBy')
            ->pluck('CreatedBy')
            ->all();
    }

    private function paginateCollection(array $rows, array $filters, string $defaultSortKey, string $defaultSortDir = 'desc'): array
    {
        $sortBy = $filters['sortBy'] ?: $defaultSortKey;
        $sortDir = $filters['sortDir'] ?: $defaultSortDir;

        usort($rows, function ($a, $b) use ($sortBy, $sortDir) {
            $va = $a[$sortBy] ?? '';
            $vb = $b[$sortBy] ?? '';
            $cmp = is_numeric($va) && is_numeric($vb)
                ? ($va <=> $vb)
                : strcmp((string) $va, (string) $vb);
            return $sortDir === 'asc' ? $cmp : -$cmp;
        });

        $total = count($rows);
        if ($filters['export']) {
            return [
                'rows' => $rows,
                'pagination' => ['page' => 1, 'perPage' => max(1, $total), 'total' => $total, 'totalPages' => 1],
            ];
        }

        $perPage = max(1, min(100, $filters['perPage']));
        $totalPages = max(1, (int) ceil($total / $perPage));
        $page = min($totalPages, max(1, $filters['page']));
        $sliced = array_slice($rows, ($page - 1) * $perPage, $perPage);

        return [
            'rows' => array_values($sliced),
            'pagination' => ['page' => $page, 'perPage' => $perPage, 'total' => $total, 'totalPages' => $totalPages],
        ];
    }

    private function buildSummaryTab(
        CarbonImmutable $startUtc,
        CarbonImmutable $endUtc,
        ?CarbonImmutable $compStartUtc,
        ?CarbonImmutable $compEndUtc,
        CarbonImmutable $startJkt,
        CarbonImmutable $endJkt,
        bool $isSimulation,
        array $filters
    ): array {
        $hasCompare = $compStartUtc !== null && $compEndUtc !== null;
        $cur = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->selectRaw('COUNT(*) as cnt, COALESCE(SUM(GREATEST(0, CAST(total_amount AS SIGNED) - CAST(COALESCE(refund_amount, 0) AS SIGNED))), 0) as rev, COALESCE(SUM(COALESCE(guest_count, 0)), 0) as guests')
            ->first();

        $rev = (int) ($cur->rev ?? 0);
        $cnt = (int) ($cur->cnt ?? 0);
        $guests = (int) ($cur->guests ?? 0);
        $aov = $cnt > 0 ? (int) round($rev / $cnt) : 0;

        $productsSold = (int) DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $w) {
                $w->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->when(($filters['orderType'] ?? 'ALL') === 'DINE_IN', fn ($q) => $q->where('orders.source', OrderSource::DineIn->value))
            ->when(($filters['orderType'] ?? 'ALL') === 'TAKEAWAY', fn ($q) => $q->where('orders.source', '!=', OrderSource::DineIn->value))
            ->when(($filters['paymentMethod'] ?? 'ALL') !== 'ALL', fn ($q) => $q->whereRaw('UPPER(orders.payment_method) = ?', [strtoupper($filters['paymentMethod'])]))
            ->sum('order_items.quantity');

        $prevRev = 0;
        $prevCnt = 0;
        $prevGuests = 0;
        $prevAov = 0;
        $prevProductsSold = 0;
        if ($hasCompare) {
            $prev = $this->paidOrders($compStartUtc, $compEndUtc, $isSimulation, $filters)
                ->selectRaw('COUNT(*) as cnt, COALESCE(SUM(GREATEST(0, CAST(total_amount AS SIGNED) - CAST(COALESCE(refund_amount, 0) AS SIGNED))), 0) as rev, COALESCE(SUM(COALESCE(guest_count, 0)), 0) as guests')
                ->first();
            $prevRev = (int) ($prev->rev ?? 0);
            $prevCnt = (int) ($prev->cnt ?? 0);
            $prevGuests = (int) ($prev->guests ?? 0);
            $prevAov = $prevCnt > 0 ? (int) round($prevRev / $prevCnt) : 0;
            $prevProductsSold = (int) DB::table('order_items')
                ->join('orders', 'orders.id', '=', 'order_items.order_id')
                ->where('orders.is_simulation', $isSimulation)
                ->where(function (Builder $w) {
                    $w->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
                })
                ->where('orders.created_at', '>=', $compStartUtc)
                ->where('orders.created_at', '<', $compEndUtc)
                ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
                ->where('orders.status', '!=', OrderStatus::Cancelled->value)
                ->when(($filters['orderType'] ?? 'ALL') === 'DINE_IN', fn ($q) => $q->where('orders.source', OrderSource::DineIn->value))
                ->when(($filters['orderType'] ?? 'ALL') === 'TAKEAWAY', fn ($q) => $q->where('orders.source', '!=', OrderSource::DineIn->value))
                ->when(($filters['paymentMethod'] ?? 'ALL') !== 'ALL', fn ($q) => $q->whereRaw('UPPER(orders.payment_method) = ?', [strtoupper($filters['paymentMethod'])]))
                ->sum('order_items.quantity');
        }

        // Adaptive interval trend series (hourly / daily / weekly / monthly)
        $trend = $this->buildAdaptiveRevenueTrend(
            $startUtc,
            $endUtc,
            $compStartUtc,
            $compEndUtc,
            $startJkt,
            $endJkt,
            $isSimulation,
            $filters
        );

        // Order type split
        $dineRow = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->where('source', OrderSource::DineIn->value)
            ->selectRaw('COUNT(*) as cnt, COALESCE(SUM(GREATEST(0, CAST(total_amount AS SIGNED) - CAST(COALESCE(refund_amount, 0) AS SIGNED))), 0) as rev')
            ->first();
        $dineCnt = (int) ($dineRow->cnt ?? 0);
        $dineRev = (int) ($dineRow->rev ?? 0);
        $takeCnt = max(0, $cnt - $dineCnt);
        $takeRev = max(0, $rev - $dineRev);

        // Payment method split (CASH & QRIS only)
        $payRows = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->whereIn(DB::raw('UPPER(payment_method)'), ['CASH', 'QRIS'])
            ->selectRaw('UPPER(payment_method) as method, COUNT(*) as cnt, COALESCE(SUM(total_amount), 0) as amount')
            ->groupByRaw('UPPER(payment_method)')
            ->get()
            ->keyBy('method');

        $cashAmt = (int) ($payRows->get('CASH')->amount ?? 0);
        $cashCnt = (int) ($payRows->get('CASH')->cnt ?? 0);
        $qrisAmt = (int) ($payRows->get('QRIS')->amount ?? 0);
        $qrisCnt = (int) ($payRows->get('QRIS')->cnt ?? 0);
        $payTotal = $cashAmt + $qrisAmt;

        // Top 5 menus (historical unit_price, with image)
        $topMenus = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->leftJoin('menu_items', 'menu_items.id', '=', 'order_items.menu_item_id')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $w) {
                $w->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->when(($filters['orderType'] ?? 'ALL') === 'DINE_IN', fn ($q) => $q->where('orders.source', OrderSource::DineIn->value))
            ->when(($filters['orderType'] ?? 'ALL') === 'TAKEAWAY', fn ($q) => $q->where('orders.source', '!=', OrderSource::DineIn->value))
            ->when(($filters['paymentMethod'] ?? 'ALL') !== 'ALL', fn ($q) => $q->whereRaw('UPPER(orders.payment_method) = ?', [strtoupper($filters['paymentMethod'])]))
            ->selectRaw('order_items.name, MAX(menu_items.category_id) as raw_cat, MAX(menu_items.details) as details_json, COALESCE(SUM(order_items.quantity), 0) as qty, COALESCE(SUM(order_items.quantity * order_items.unit_price), 0) as rev')
            ->groupBy('order_items.name')
            ->orderByDesc('qty')
            ->orderByDesc('rev')
            ->limit(5)
            ->get()
            ->values()
            ->map(function ($r, $i) {
                $details = $r->details_json ? json_decode($r->details_json, true) : [];
                return [
                    'rank' => $i + 1,
                    'name' => $r->name,
                    'category' => $this->mapCategoryLabel($r->raw_cat),
                    'image' => $details['image'] ?? null,
                    'qty' => (int) $r->qty,
                    'revenue' => (int) $r->rev,
                ];
            })
            ->all();

        // 5 Menu Kurang Diminati (active, in-stock, non-archived, created before endUtc)
        $soldByName = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $w) {
                $w->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->when(($filters['orderType'] ?? 'ALL') === 'DINE_IN', fn ($q) => $q->where('orders.source', OrderSource::DineIn->value))
            ->when(($filters['orderType'] ?? 'ALL') === 'TAKEAWAY', fn ($q) => $q->where('orders.source', '!=', OrderSource::DineIn->value))
            ->when(($filters['paymentMethod'] ?? 'ALL') !== 'ALL', fn ($q) => $q->whereRaw('UPPER(orders.payment_method) = ?', [strtoupper($filters['paymentMethod'])]))
            ->selectRaw('order_items.name, COALESCE(SUM(order_items.quantity), 0) as qty, COALESCE(SUM(order_items.quantity * order_items.unit_price), 0) as rev')
            ->groupBy('order_items.name')
            ->get()
            ->keyBy('name');

        $eligibleMenus = DB::table('menu_items')
            ->join('stocks', 'stocks.id', '=', 'menu_items.stock_id')
            ->whereNull('menu_items.deleted_at')
            ->where(function (Builder $w) {
                $w->where('menu_items.IsDeleted', 0)->orWhereNull('menu_items.IsDeleted');
            })
            ->where('menu_items.created_at', '<=', $endUtc)
            ->where(function (Builder $w) use ($startUtc, $endUtc) {
                $w->where('stocks.available', true)
                    ->orWhereExists(function (Builder $sub) use ($startUtc, $endUtc) {
                        $sub->selectRaw('1')
                            ->from('stock_availability_histories')
                            ->whereColumn('stock_availability_histories.stock_id', 'menu_items.stock_id')
                            ->where('stock_availability_histories.available', true)
                            ->where('stock_availability_histories.changed_at', '>=', $startUtc)
                            ->where('stock_availability_histories.changed_at', '<=', $endUtc);
                    });
            })
            ->selectRaw('menu_items.name, MAX(menu_items.category_id) as raw_cat, MAX(menu_items.details) as details_json')
            ->groupBy('menu_items.name')
            ->get();

        $lowMenus = $eligibleMenus->map(function ($m) use ($soldByName) {
            $sold = $soldByName->get($m->name);
            $details = $m->details_json ? json_decode($m->details_json, true) : [];
            return [
                'name' => $m->name,
                'category' => $this->mapCategoryLabel($m->raw_cat),
                'image' => $details['image'] ?? null,
                'qty' => (int) ($sold->qty ?? 0),
                'revenue' => (int) ($sold->rev ?? 0),
            ];
        })
            ->sortBy([['qty', 'asc'], ['revenue', 'asc'], ['name', 'asc']])
            ->take(5)
            ->values()
            ->map(fn ($item, $i) => ['rank' => $i + 1, ...$item])
            ->all();

        // Heatmap Jam Keramaian (WIB)
        $heatmap = $this->buildCrowdHeatmap($startUtc, $endUtc, $startJkt, $endJkt, $isSimulation, $filters);

        // Ringkasan Operasional
        $cancelledCount = $this->baseOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->where('status', OrderStatus::Cancelled->value)
            ->count();

        $compTarget = max(1, (int) (DB::table('report_settings')->where('key', 'service_target_completion_min')->value('value') ?? 15));
        $completedRows = $this->baseOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->where('status', OrderStatus::Completed->value)
            ->whereNotNull('created_at')
            ->whereNotNull('completed_at')
            ->get(['created_at', 'completed_at']);

        $serviceDurs = [];
        foreach ($completedRows as $cr) {
            $cMs = strtotime((string) $cr->created_at);
            $dMs = strtotime((string) $cr->completed_at);
            if ($cMs !== false && $dMs !== false && $dMs >= $cMs) {
                $serviceDurs[] = ($dMs - $cMs) / 60;
            }
        }
        $avgServiceMin = count($serviceDurs) > 0 ? round(array_sum($serviceDurs) / count($serviceDurs), 1) : null;
        $lateOrdersCount = count($serviceDurs) > 0
            ? count(array_filter($serviceDurs, static fn ($m) => $m > $compTarget))
            : null;

        // Historical Table Occupancy from table_occupancy_logs
        $activeTablesCount = max(1, (int) DB::table('restaurant_tables')->whereNull('deleted_at')->count());
        $daysInPeriod = max(1, (int) $startJkt->diffInDays($endJkt->min(CarbonImmutable::now('Asia/Jakarta')->startOfDay())) + 1);
        $totalCapacityMinutes = $activeTablesCount * $daysInPeriod * (14 * 60); // 14 operating hours/day (09:00-23:00)
        $occupiedMinutes = (int) DB::table('table_occupancy_logs')
            ->where('is_simulation', $isSimulation)
            ->where('started_at', '>=', $startUtc)
            ->where('started_at', '<', $endUtc)
            ->sum('duration_minutes');
        $historicalOccupancyPct = $occupiedMinutes > 0 && $totalCapacityMinutes > 0
            ? min(100.0, round(($occupiedMinutes / $totalCapacityMinutes) * 100, 1))
            : null;

        // Category breakdown (Section J - Detail Penjualan per Kategori)
        $catItemRows = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->leftJoin('menu_items', 'menu_items.id', '=', 'order_items.menu_item_id')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $w) {
                $w->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->when(($filters['orderType'] ?? 'ALL') === 'DINE_IN', fn ($q) => $q->where('orders.source', OrderSource::DineIn->value))
            ->when(($filters['orderType'] ?? 'ALL') === 'TAKEAWAY', fn ($q) => $q->where('orders.source', '!=', OrderSource::DineIn->value))
            ->when(($filters['paymentMethod'] ?? 'ALL') !== 'ALL', fn ($q) => $q->whereRaw('UPPER(orders.payment_method) = ?', [strtoupper($filters['paymentMethod'])]))
            ->selectRaw('order_items.name, MAX(menu_items.category_id) as raw_cat, COALESCE(SUM(order_items.quantity), 0) as qty, COALESCE(SUM(order_items.quantity * order_items.unit_price), 0) as rev')
            ->groupBy('order_items.name')
            ->get();

        $catBuckets = [];
        $catTotalRev = 0;
        foreach ($catItemRows as $cr) {
            $catName = $this->mapCategoryLabel($cr->raw_cat);
            if (! isset($catBuckets[$catName])) {
                $catBuckets[$catName] = ['category' => $catName, 'menuCount' => 0, 'qty' => 0, 'revenue' => 0];
            }
            $qVal = (int) $cr->qty;
            $rVal = (int) $cr->rev;
            if ($qVal > 0) {
                $catBuckets[$catName]['menuCount']++;
            }
            $catBuckets[$catName]['qty'] += $qVal;
            $catBuckets[$catName]['revenue'] += $rVal;
            $catTotalRev += $rVal;
        }
        $categoryBreakdown = collect($catBuckets)
            ->sortByDesc('revenue')
            ->values()
            ->map(fn ($b) => [
                'category' => $b['category'],
                'menuCount' => $b['menuCount'],
                'qty' => $b['qty'],
                'revenue' => $b['revenue'],
                'pct' => $catTotalRev > 0 ? round(($b['revenue'] / $catTotalRev) * 100, 1) : 0.0,
            ])
            ->all();

        // Payment detail per interval (Section K - Detail Pembayaran)
        $daysSpan = max(1, (int) $startJkt->diffInDays($endJkt) + 1);
        $intervalExpr = $daysSpan === 1 ? $this->hourExpr() : $this->dateExpr();
        $pmRows = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->selectRaw("{$intervalExpr} as k, UPPER(payment_method) as pm, COUNT(*) as cnt, COALESCE(SUM(GREATEST(0, CAST(total_amount AS SIGNED) - CAST(COALESCE(refund_amount, 0) AS SIGNED))), 0) as rev")
            ->groupByRaw("{$intervalExpr}, UPPER(payment_method)")
            ->get();

        $pmMap = [];
        foreach ($pmRows as $pr) {
            $rawKey = (string) $pr->k;
            if ($daysSpan === 1) {
                $bucketKey = $startJkt->format('Y-m-d').' '.str_pad($rawKey, 2, '0', STR_PAD_LEFT).':00';
            } elseif ($daysSpan <= 31) {
                $bucketKey = $rawKey;
            } elseif ($daysSpan <= 90) {
                $bucketKey = CarbonImmutable::parse($rawKey, 'Asia/Jakarta')->startOfWeek(CarbonImmutable::MONDAY)->format('Y-m-d');
            } else {
                $bucketKey = substr($rawKey, 0, 7);
            }

            if (! isset($pmMap[$bucketKey])) {
                $pmMap[$bucketKey] = ['cashCount' => 0, 'cashAmount' => 0, 'qrisCount' => 0, 'qrisAmount' => 0];
            }
            $pm = strtoupper((string) $pr->pm);
            if ($pm === 'CASH') {
                $pmMap[$bucketKey]['cashCount'] += (int) $pr->cnt;
                $pmMap[$bucketKey]['cashAmount'] += (int) $pr->rev;
            } elseif ($pm === 'QRIS') {
                $pmMap[$bucketKey]['qrisCount'] += (int) $pr->cnt;
                $pmMap[$bucketKey]['qrisAmount'] += (int) $pr->rev;
            }
        }
        $paymentDetail = array_map(function ($t) use ($pmMap) {
            $b = $pmMap[$t['date']] ?? ['cashCount' => 0, 'cashAmount' => 0, 'qrisCount' => 0, 'qrisAmount' => 0];
            return [
                'date' => $t['date'],
                'label' => $t['label'],
                'cashCount' => $b['cashCount'],
                'cashAmount' => $b['cashAmount'],
                'qrisCount' => $b['qrisCount'],
                'qrisAmount' => $b['qrisAmount'],
                'totalCount' => $b['cashCount'] + $b['qrisCount'],
                'totalAmount' => $b['cashAmount'] + $b['qrisAmount'],
            ];
        }, $trend);

        return [
            'kpis' => [
                'revenue' => ['value' => $rev, 'prev' => $hasCompare ? $prevRev : null, 'deltaPct' => $this->deltaPct($rev, $prevRev, $hasCompare)],
                'orders' => ['value' => $cnt, 'prev' => $hasCompare ? $prevCnt : null, 'deltaPct' => $this->deltaPct($cnt, $prevCnt, $hasCompare)],
                'customers' => ['value' => $guests, 'prev' => $hasCompare ? $prevGuests : null, 'deltaPct' => $this->deltaPct($guests, $prevGuests, $hasCompare)],
                'productsSold' => ['value' => $productsSold, 'prev' => $hasCompare ? $prevProductsSold : null, 'deltaPct' => $this->deltaPct($productsSold, $prevProductsSold, $hasCompare)],
                'aov' => ['value' => $aov, 'prev' => $hasCompare ? $prevAov : null, 'deltaPct' => $this->deltaPct($aov, $prevAov, $hasCompare)],
            ],
            'trend' => $trend,
            'orderTypes' => [
                ['label' => 'Dine In', 'count' => $dineCnt, 'pct' => $cnt > 0 ? round(($dineCnt / $cnt) * 100, 1) : 0, 'revenue' => $dineRev, 'aov' => $dineCnt > 0 ? (int) round($dineRev / $dineCnt) : 0],
                ['label' => 'Takeaway', 'count' => $takeCnt, 'pct' => $cnt > 0 ? round(($takeCnt / $cnt) * 100, 1) : 0, 'revenue' => $takeRev, 'aov' => $takeCnt > 0 ? (int) round($takeRev / $takeCnt) : 0],
            ],
            'payments' => [
                ['method' => 'Cash', 'amount' => $cashAmt, 'count' => $cashCnt, 'pct' => $payTotal > 0 ? round(($cashAmt / $payTotal) * 100, 1) : 0],
                ['method' => 'QRIS', 'amount' => $qrisAmt, 'count' => $qrisCnt, 'pct' => $payTotal > 0 ? round(($qrisAmt / $payTotal) * 100, 1) : 0],
            ],
            'topMenus' => $topMenus,
            'lowMenus' => $lowMenus,
            'heatmap' => $heatmap,
            'operational' => [
                'cancelledCount' => $cancelledCount,
                'historicalOccupancyPct' => $historicalOccupancyPct,
                'avgServiceMin' => $avgServiceMin,
                'lateOrdersCount' => $lateOrdersCount,
                'completionTargetMin' => $compTarget,
            ],
            'categoryBreakdown' => $categoryBreakdown,
            'paymentDetail' => $paymentDetail,
            'table' => $this->paginateCollection($trend, $filters, 'date', 'desc'),
        ];
    }

    private function mapCategoryLabel(?string $rawCat): string
    {
        $c = strtolower((string) $rawCat);
        foreach (self::CATEGORY_MAP as $canon => $ids) {
            if (in_array($c, $ids, true)) {
                return ucfirst($canon);
            }
        }
        return $rawCat ? ucfirst($rawCat) : 'Lainnya';
    }

    private function buildCrowdHeatmap(
        CarbonImmutable $startUtc,
        CarbonImmutable $endUtc,
        CarbonImmutable $startJkt,
        CarbonImmutable $endJkt,
        bool $isSimulation,
        array $filters
    ): array {
        $nowJkt = CarbonImmutable::now('Asia/Jakarta');
        $effectiveEnd = $endJkt->min($nowJkt->startOfDay());
        if ($effectiveEnd->lessThan($startJkt)) {
            $effectiveEnd = $startJkt;
        }

        // Count how many times each ISO weekday (1=Mon..7=Sun) occurs in period
        $occurrences = [];
        for ($c = $startJkt; $c->lessThanOrEqualTo($effectiveEnd); $c = $c->addDay()) {
            $iso = $c->dayOfWeekIso;
            $occurrences[$iso] = ($occurrences[$iso] ?? 0) + 1;
        }

        $orders = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->get(['created_at', 'total_amount', 'refund_amount']);

        $gridCounts = [];
        $gridRev = [];
        foreach ($orders as $o) {
            $dt = CarbonImmutable::parse($o->created_at, 'UTC')->setTimezone('Asia/Jakarta');
            $iso = $dt->dayOfWeekIso;
            $hr = $dt->hour;
            if ($hr < 9 || $hr > 23) {
                continue;
            }
            $gridCounts[$iso][$hr] = ($gridCounts[$iso][$hr] ?? 0) + 1;
            $net = max(0, (int) $o->total_amount - (int) ($o->refund_amount ?? 0));
            $gridRev[$iso][$hr] = ($gridRev[$iso][$hr] ?? 0) + $net;
        }

        $dayNames = [1 => 'Senin', 2 => 'Selasa', 3 => 'Rabu', 4 => 'Kamis', 5 => 'Jumat', 6 => 'Sabtu', 7 => 'Minggu'];
        $maxAvg = 0.0;
        foreach ($occurrences as $iso => $occ) {
            for ($h = 9; $h <= 23; $h++) {
                $avg = ($gridCounts[$iso][$h] ?? 0) / max(1, $occ);
                if ($avg > $maxAvg) {
                    $maxAvg = $avg;
                }
            }
        }

        $rows = [];
        $dayTotals = [];
        $hourTotals = array_fill(9, 15, 0);

        foreach ($dayNames as $iso => $name) {
            if (! isset($occurrences[$iso])) {
                continue;
            }
            $occ = $occurrences[$iso];
            $cells = [];
            $daySum = 0;
            for ($h = 9; $h <= 23; $h++) {
                $cnt = $gridCounts[$iso][$h] ?? 0;
                $rev = $gridRev[$iso][$h] ?? 0;
                $avg = round($cnt / max(1, $occ), 1);
                $daySum += $cnt;
                $hourTotals[$h] += $cnt;

                $level = 0;
                if ($cnt > 0 && $maxAvg > 0) {
                    $ratio = $avg / $maxAvg;
                    $level = $ratio >= 0.75 ? 4 : ($ratio >= 0.5 ? 3 : ($ratio >= 0.25 ? 2 : 1));
                }

                $cells[] = [
                    'hour' => $h,
                    'range' => str_pad((string) $h, 2, '0', STR_PAD_LEFT).':00–'.str_pad((string) ($h + 1), 2, '0', STR_PAD_LEFT).':00',
                    'orders' => $cnt,
                    'avgOrders' => $avg,
                    'revenue' => $rev,
                    'level' => $level,
                ];
            }
            $dayTotals[$name] = round($daySum / max(1, $occ), 1);
            $rows[] = [
                'dayIndex' => $iso,
                'dayName' => $name,
                'occurrences' => $occ,
                'cells' => $cells,
            ];
        }

        arsort($dayTotals);
        $busiestDay = count($dayTotals) > 0 && reset($dayTotals) > 0 ? array_key_first($dayTotals) : '—';
        asort($dayTotals);
        $quietestDay = count($dayTotals) > 0 && count($orders) > 0 ? array_key_first($dayTotals) : '—';

        arsort($hourTotals);
        $busiestHr = count($orders) > 0 ? str_pad((string) array_key_first($hourTotals), 2, '0', STR_PAD_LEFT).':00' : '—';
        $nonZeroHours = array_filter($hourTotals, static fn ($v) => $v > 0);
        asort($nonZeroHours);
        $quietestHr = count($nonZeroHours) > 0 ? str_pad((string) array_key_first($nonZeroHours), 2, '0', STR_PAD_LEFT).':00' : '—';

        return [
            'rows' => $rows,
            'summary' => [
                'busiestDay' => $busiestDay,
                'busiestHour' => $busiestHr,
                'quietestDay' => $quietestDay,
                'quietestHour' => $quietestHr,
            ],
        ];
    }

    private function buildAdaptiveRevenueTrend(
        CarbonImmutable $startUtc,
        CarbonImmutable $endUtc,
        ?CarbonImmutable $compStartUtc,
        ?CarbonImmutable $compEndUtc,
        CarbonImmutable $startJkt,
        CarbonImmutable $endJkt,
        bool $isSimulation,
        array $filters
    ): array {
        $hasCompare = $compStartUtc !== null && $compEndUtc !== null;
        $daysSpan = max(1, (int) $startJkt->diffInDays($endJkt) + 1);
        $nowJkt = CarbonImmutable::now('Asia/Jakarta');
        $effectiveEndJkt = $endJkt->min($nowJkt->startOfDay());
        if ($effectiveEndJkt->lessThan($startJkt)) {
            $effectiveEndJkt = $startJkt;
        }

        $queryMetricsByBucket = function (CarbonImmutable $sUtc, CarbonImmutable $eUtc, string $expr) use ($isSimulation, $filters): array {
            $ordRows = $this->paidOrders($sUtc, $eUtc, $isSimulation, $filters)
                ->selectRaw("{$expr} as k, COALESCE(SUM(GREATEST(0, CAST(total_amount AS SIGNED) - CAST(COALESCE(refund_amount, 0) AS SIGNED))), 0) as rev, COUNT(*) as cnt, COALESCE(SUM(COALESCE(guest_count, 0)), 0) as guests")
                ->groupByRaw($expr)
                ->get()
                ->keyBy('k');

            $prodRows = DB::table('order_items')
                ->join('orders', 'orders.id', '=', 'order_items.order_id')
                ->where('orders.is_simulation', $isSimulation)
                ->where(function (Builder $w) {
                    $w->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
                })
                ->where('orders.created_at', '>=', $sUtc)
                ->where('orders.created_at', '<', $eUtc)
                ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
                ->where('orders.status', '!=', OrderStatus::Cancelled->value)
                ->when(($filters['orderType'] ?? 'ALL') === 'DINE_IN', fn ($q) => $q->where('orders.source', OrderSource::DineIn->value))
                ->when(($filters['orderType'] ?? 'ALL') === 'TAKEAWAY', fn ($q) => $q->where('orders.source', '!=', OrderSource::DineIn->value))
                ->when(($filters['paymentMethod'] ?? 'ALL') !== 'ALL', fn ($q) => $q->whereRaw('UPPER(orders.payment_method) = ?', [strtoupper($filters['paymentMethod'])]))
                ->selectRaw("{$expr} as k, COALESCE(SUM(order_items.quantity), 0) as qty")
                ->groupByRaw($expr)
                ->get()
                ->keyBy('k');

            return [$ordRows, $prodRows];
        };

        if ($daysSpan === 1) {
            $hourExpr = $this->hourExpr();
            [$ordRows, $prodRows] = $queryMetricsByBucket($startUtc, $endUtc, $hourExpr);
            [$compOrd, $compProd] = $hasCompare ? $queryMetricsByBucket($compStartUtc, $compEndUtc, $hourExpr) : [collect(), collect()];

            $maxHr = $startJkt->isSameDay($nowJkt) ? min(23, max(9, $nowJkt->hour)) : 23;
            $trend = [];
            for ($h = 9; $h <= $maxHr; $h++) {
                $r = $ordRows->get($h);
                $p = $prodRows->get($h);
                $cr = $compOrd->get($h);
                $cp = $compProd->get($h);
                $trend[] = [
                    'label' => str_pad((string) $h, 2, '0', STR_PAD_LEFT).':00',
                    'date' => $startJkt->format('Y-m-d').' '.str_pad((string) $h, 2, '0', STR_PAD_LEFT).':00',
                    'revenue' => (int) ($r->rev ?? 0),
                    'orders' => (int) ($r->cnt ?? 0),
                    'customers' => (int) ($r->guests ?? 0),
                    'productsSold' => (int) ($p->qty ?? 0),
                    'compareRevenue' => $hasCompare ? (int) ($cr->rev ?? 0) : null,
                    'compareOrders' => $hasCompare ? (int) ($cr->cnt ?? 0) : null,
                    'compareCustomers' => $hasCompare ? (int) ($cr->guests ?? 0) : null,
                    'compareProductsSold' => $hasCompare ? (int) ($cp->qty ?? 0) : null,
                ];
            }
            return $trend;
        }

        $dateExpr = $this->dateExpr();
        [$dailyOrd, $dailyProd] = $queryMetricsByBucket($startUtc, $endUtc, $dateExpr);
        [$compOrdRaw, $compProdRaw] = $hasCompare ? $queryMetricsByBucket($compStartUtc, $compEndUtc, $dateExpr) : [collect(), collect()];
        $compOrdList = $compOrdRaw->sortKeys()->values();
        $compProdList = $compProdRaw->sortKeys()->values();

        if ($daysSpan <= 31) {
            $trend = [];
            $idx = 0;
            for ($c = $startJkt; $c->lessThanOrEqualTo($effectiveEndJkt); $c = $c->addDay()) {
                $key = $c->format('Y-m-d');
                $r = $dailyOrd->get($key);
                $p = $dailyProd->get($key);
                $cr = $compOrdList->get($idx);
                $cp = $compProdList->get($idx);
                $trend[] = [
                    'label' => $c->format('d/m'),
                    'date' => $key,
                    'revenue' => (int) ($r->rev ?? 0),
                    'orders' => (int) ($r->cnt ?? 0),
                    'customers' => (int) ($r->guests ?? 0),
                    'productsSold' => (int) ($p->qty ?? 0),
                    'compareRevenue' => $hasCompare ? (int) ($cr->rev ?? 0) : null,
                    'compareOrders' => $hasCompare ? (int) ($cr->cnt ?? 0) : null,
                    'compareCustomers' => $hasCompare ? (int) ($cr->guests ?? 0) : null,
                    'compareProductsSold' => $hasCompare ? (int) ($cp->qty ?? 0) : null,
                ];
                $idx++;
            }
            return $trend;
        }

        $buckets = [];
        $compBuckets = [];
        $idx = 0;
        for ($c = $startJkt; $c->lessThanOrEqualTo($effectiveEndJkt); $c = $c->addDay()) {
            $key = $c->format('Y-m-d');
            $bucketKey = $daysSpan <= 90
                ? $c->startOfWeek(CarbonImmutable::MONDAY)->format('Y-m-d')
                : $c->format('Y-m');
            $bucketLabel = $daysSpan <= 90
                ? 'Mgg '.$c->startOfWeek(CarbonImmutable::MONDAY)->format('d/m')
                : $c->locale('id')->translatedFormat('M Y');

            if (! isset($buckets[$bucketKey])) {
                $buckets[$bucketKey] = ['label' => $bucketLabel, 'date' => $bucketKey, 'revenue' => 0, 'orders' => 0, 'customers' => 0, 'productsSold' => 0];
                $compBuckets[$bucketKey] = ['rev' => 0, 'cnt' => 0, 'guests' => 0, 'qty' => 0];
            }
            $r = $dailyOrd->get($key);
            $p = $dailyProd->get($key);
            $buckets[$bucketKey]['revenue'] += (int) ($r->rev ?? 0);
            $buckets[$bucketKey]['orders'] += (int) ($r->cnt ?? 0);
            $buckets[$bucketKey]['customers'] += (int) ($r->guests ?? 0);
            $buckets[$bucketKey]['productsSold'] += (int) ($p->qty ?? 0);
            if ($hasCompare) {
                $cr = $compOrdList->get($idx);
                $cp = $compProdList->get($idx);
                $compBuckets[$bucketKey]['rev'] += (int) ($cr->rev ?? 0);
                $compBuckets[$bucketKey]['cnt'] += (int) ($cr->cnt ?? 0);
                $compBuckets[$bucketKey]['guests'] += (int) ($cr->guests ?? 0);
                $compBuckets[$bucketKey]['qty'] += (int) ($cp->qty ?? 0);
            }
            $idx++;
        }

        $trend = [];
        foreach ($buckets as $k => $b) {
            $b['compareRevenue'] = $hasCompare ? $compBuckets[$k]['rev'] : null;
            $b['compareOrders'] = $hasCompare ? $compBuckets[$k]['cnt'] : null;
            $b['compareCustomers'] = $hasCompare ? $compBuckets[$k]['guests'] : null;
            $b['compareProductsSold'] = $hasCompare ? $compBuckets[$k]['qty'] : null;
            $trend[] = $b;
        }
        return $trend;
    }

    private function buildSalesTab(
        CarbonImmutable $startUtc,
        CarbonImmutable $endUtc,
        ?CarbonImmutable $compStartUtc,
        ?CarbonImmutable $compEndUtc,
        CarbonImmutable $startJkt,
        CarbonImmutable $endJkt,
        bool $isSimulation,
        array $filters
    ): array {
        $hasCompare = $compStartUtc !== null && $compEndUtc !== null;
        $nowJkt = CarbonImmutable::now('Asia/Jakarta');
        $effectiveEndJkt = $endJkt->min($nowJkt->startOfDay());
        if ($effectiveEndJkt->lessThan($startJkt)) {
            $effectiveEndJkt = $startJkt;
        }
        $daysSpan = max(1, (int) $startJkt->diffInDays($endJkt) + 1);

        $agg = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->selectRaw('COUNT(*) as cnt, COALESCE(SUM(total_amount), 0) as gross, COALESCE(SUM(GREATEST(0, CAST(total_amount AS SIGNED) - CAST(COALESCE(refund_amount, 0) AS SIGNED))), 0) as net, COALESCE(SUM(COALESCE(guest_count, 0)), 0) as guests')
            ->first();

        $gross = (int) ($agg->gross ?? 0);
        $net = (int) ($agg->net ?? 0);
        $cnt = (int) ($agg->cnt ?? 0);
        $guests = (int) ($agg->guests ?? 0);
        $discountTotal = 0;
        $aov = $cnt > 0 ? (int) round($net / $cnt) : 0;

        $productsSold = (int) DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $w) {
                $w->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->when(($filters['orderType'] ?? 'ALL') === 'DINE_IN', fn ($q) => $q->where('orders.source', OrderSource::DineIn->value))
            ->when(($filters['orderType'] ?? 'ALL') === 'TAKEAWAY', fn ($q) => $q->where('orders.source', '!=', OrderSource::DineIn->value))
            ->when(($filters['paymentMethod'] ?? 'ALL') !== 'ALL', fn ($q) => $q->whereRaw('UPPER(orders.payment_method) = ?', [strtoupper($filters['paymentMethod'])]))
            ->sum('order_items.quantity');

        $prevGross = 0;
        $prevNet = 0;
        $prevCnt = 0;
        $prevAov = 0;
        $prevProducts = 0;
        if ($hasCompare) {
            $prevAgg = $this->paidOrders($compStartUtc, $compEndUtc, $isSimulation, $filters)
                ->selectRaw('COUNT(*) as cnt, COALESCE(SUM(total_amount), 0) as gross, COALESCE(SUM(GREATEST(0, CAST(total_amount AS SIGNED) - CAST(COALESCE(refund_amount, 0) AS SIGNED))), 0) as net')
                ->first();
            $prevGross = (int) ($prevAgg->gross ?? 0);
            $prevNet = (int) ($prevAgg->net ?? 0);
            $prevCnt = (int) ($prevAgg->cnt ?? 0);
            $prevAov = $prevCnt > 0 ? (int) round($prevNet / $prevCnt) : 0;
            $prevProducts = (int) DB::table('order_items')
                ->join('orders', 'orders.id', '=', 'order_items.order_id')
                ->where('orders.is_simulation', $isSimulation)
                ->where(function (Builder $w) {
                    $w->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
                })
                ->where('orders.created_at', '>=', $compStartUtc)
                ->where('orders.created_at', '<', $compEndUtc)
                ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
                ->where('orders.status', '!=', OrderStatus::Cancelled->value)
                ->when(($filters['orderType'] ?? 'ALL') === 'DINE_IN', fn ($q) => $q->where('orders.source', OrderSource::DineIn->value))
                ->when(($filters['orderType'] ?? 'ALL') === 'TAKEAWAY', fn ($q) => $q->where('orders.source', '!=', OrderSource::DineIn->value))
                ->when(($filters['paymentMethod'] ?? 'ALL') !== 'ALL', fn ($q) => $q->whereRaw('UPPER(orders.payment_method) = ?', [strtoupper($filters['paymentMethod'])]))
                ->sum('order_items.quantity');
        }

        // Adaptive trend series (same bucket engine as Ringkasan)
        $rawTrend = $this->buildAdaptiveRevenueTrend(
            $startUtc,
            $endUtc,
            $compStartUtc,
            $compEndUtc,
            $startJkt,
            $endJkt,
            $isSimulation,
            $filters
        );

        $trend = array_map(function ($t) use ($hasCompare) {
            $ord = (int) ($t['orders'] ?? 0);
            $netVal = (int) ($t['revenue'] ?? 0);
            $cmpNet = $hasCompare ? (int) ($t['compareRevenue'] ?? 0) : null;
            return [
                'date' => $t['date'],
                'label' => $t['label'],
                'orders' => $ord,
                'customers' => (int) ($t['customers'] ?? 0),
                'productsSold' => (int) ($t['productsSold'] ?? 0),
                'gross' => $netVal,
                'discount' => 0,
                'net' => $netVal,
                'aov' => $ord > 0 ? (int) round($netVal / $ord) : 0,
                'compareGross' => $cmpNet,
                'compareNet' => $cmpNet,
                'compareOrders' => $t['compareOrders'],
                'compareProductsSold' => $t['compareProductsSold'],
                'deltaPct' => $hasCompare ? $this->deltaPct($netVal, $cmpNet ?? 0, true) : null,
            ];
        }, $rawTrend);

        // Search filter on table rows if provided
        $searchTerm = strtolower(trim((string) ($filters['search'] ?? '')));
        $filteredTableRows = $searchTerm === ''
            ? $trend
            : array_values(array_filter($trend, fn ($r) => str_contains(strtolower($r['date'].' '.$r['label']), $searchTerm)));

        // Penjualan per Kategori (actual DB categories + historical unit_price)
        $catRows = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->leftJoin('menu_items', 'menu_items.id', '=', 'order_items.menu_item_id')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $w) {
                $w->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->when(($filters['orderType'] ?? 'ALL') === 'DINE_IN', fn ($q) => $q->where('orders.source', OrderSource::DineIn->value))
            ->when(($filters['orderType'] ?? 'ALL') === 'TAKEAWAY', fn ($q) => $q->where('orders.source', '!=', OrderSource::DineIn->value))
            ->when(($filters['paymentMethod'] ?? 'ALL') !== 'ALL', fn ($q) => $q->whereRaw('UPPER(orders.payment_method) = ?', [strtoupper($filters['paymentMethod'])]))
            ->selectRaw('menu_items.category_id as raw_cat, COALESCE(SUM(order_items.quantity), 0) as qty, COALESCE(SUM(order_items.quantity * order_items.unit_price), 0) as rev')
            ->groupBy('menu_items.category_id')
            ->get();

        $catMerged = [];
        $catTotalRev = 0;
        foreach ($catRows as $cr) {
            $label = $this->mapCategoryLabel($cr->raw_cat);
            if (! isset($catMerged[$label])) {
                $catMerged[$label] = ['category' => $label, 'revenue' => 0, 'qty' => 0];
            }
            $rVal = (int) $cr->rev;
            $catMerged[$label]['revenue'] += $rVal;
            $catMerged[$label]['qty'] += (int) $cr->qty;
            $catTotalRev += $rVal;
        }
        $byCategory = collect($catMerged)
            ->sortByDesc('revenue')
            ->values()
            ->map(fn ($c) => [
                'category' => $c['category'],
                'revenue' => $c['revenue'],
                'qty' => $c['qty'],
                'pct' => $catTotalRev > 0 ? round(($c['revenue'] / $catTotalRev) * 100, 1) : 0.0,
            ])
            ->all();

        // Analisis Pencapaian Target (reuses Dashboard's report_settings.daily_sales_target)
        $targetSetting = DB::table('report_settings')->where('key', 'daily_sales_target')->first();
        $dailyTarget = ($targetSetting && is_numeric($targetSetting->value) && (int) $targetSetting->value > 0)
            ? (int) $targetSetting->value
            : null;
        $activeDaysInPeriod = max(1, (int) $startJkt->diffInDays($effectiveEndJkt) + 1);
        $isHistoricalPeriod = $endJkt->lessThan($nowJkt->startOfDay());
        $hasPartialFilter = ($filters['orderType'] ?? 'ALL') !== 'ALL'
            || ($filters['paymentMethod'] ?? 'ALL') !== 'ALL'
            || ($filters['category'] ?? 'ALL') !== 'ALL';

        if (! $dailyTarget) {
            $targetPerformance = [
                'configured' => false,
                'dailyTarget' => null,
                'periodTarget' => null,
                'actualNet' => $net,
                'achievementPct' => 0.0,
                'shortfall' => 0,
                'surplus' => 0,
                'status' => 'Target Belum Ditetapkan',
                'isHistoricalPeriod' => $isHistoricalPeriod,
                'hasPartialFilter' => $hasPartialFilter,
                'note' => 'Target penjualan harian belum dikonfigurasi pada pengaturan Dashboard.',
            ];
        } else {
            $periodTarget = $dailyTarget * $activeDaysInPeriod;
            $achPct = $periodTarget > 0 ? round(($net / $periodTarget) * 100, 2) : 0.0;
            $shortfall = max(0, $periodTarget - $net);
            $surplus = max(0, $net - $periodTarget);
            $status = $achPct >= 100 ? 'Target Tercapai' : ($achPct >= 75 ? 'Mendekati Target' : 'Di Bawah Target');
            $notes = [];
            if ($isHistoricalPeriod) {
                $notes[] = 'Menggunakan target harian aktif saat ini (riwayat target historis belum tersedia).';
            }
            if ($hasPartialFilter) {
                $notes[] = 'Filter parsial aktif: pendapatan terfilter dibandingkan terhadap target keseluruhan restoran.';
            }
            $targetPerformance = [
                'configured' => true,
                'dailyTarget' => $dailyTarget,
                'periodTarget' => $periodTarget,
                'actualNet' => $net,
                'achievementPct' => $achPct,
                'shortfall' => $shortfall,
                'surplus' => $surplus,
                'status' => $status,
                'isHistoricalPeriod' => $isHistoricalPeriod,
                'hasPartialFilter' => $hasPartialFilter,
                'note' => implode(' ', $notes),
            ];
        }

        // Penjualan berdasarkan Jenis Pesanan (percentage based on REVENUE)
        $dineAgg = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->where('source', OrderSource::DineIn->value)
            ->selectRaw('COUNT(*) as cnt, COALESCE(SUM(GREATEST(0, CAST(total_amount AS SIGNED) - CAST(COALESCE(refund_amount, 0) AS SIGNED))), 0) as rev')
            ->first();
        $dineCnt = (int) ($dineAgg->cnt ?? 0);
        $dineRev = (int) ($dineAgg->rev ?? 0);
        $takeCnt = max(0, $cnt - $dineCnt);
        $takeRev = max(0, $net - $dineRev);
        $byOrderType = [
            [
                'label' => 'Dine In',
                'revenue' => $dineRev,
                'orders' => $dineCnt,
                'pct' => $net > 0 ? round(($dineRev / $net) * 100, 1) : 0.0,
                'aov' => $dineCnt > 0 ? (int) round($dineRev / $dineCnt) : 0,
            ],
            [
                'label' => 'Takeaway',
                'revenue' => $takeRev,
                'orders' => $takeCnt,
                'pct' => $net > 0 ? round(($takeRev / $net) * 100, 1) : 0.0,
                'aov' => $takeCnt > 0 ? (int) round($takeRev / $takeCnt) : 0,
            ],
        ];

        // Penjualan per Jam (09:00..23:00 operational + outside indicator, WIB)
        $hourExpr = $this->hourExpr();
        $hourRowsRaw = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->selectRaw("{$hourExpr} as hr, COALESCE(SUM(GREATEST(0, CAST(total_amount AS SIGNED) - CAST(COALESCE(refund_amount, 0) AS SIGNED))), 0) as rev, COUNT(*) as cnt")
            ->groupByRaw($hourExpr)
            ->get()
            ->keyBy(fn ($r) => (int) $r->hr);

        $byHour = [];
        for ($h = 9; $h <= 23; $h++) {
            $r = $hourRowsRaw->get($h);
            $byHour[] = [
                'hourNum' => $h,
                'hour' => str_pad((string) $h, 2, '0', STR_PAD_LEFT).':00',
                'interval' => str_pad((string) $h, 2, '0', STR_PAD_LEFT).':00–'.str_pad((string) ($h + 1), 2, '0', STR_PAD_LEFT).':00',
                'revenue' => (int) ($r->rev ?? 0),
                'orders' => (int) ($r->cnt ?? 0),
                'isOperational' => true,
            ];
        }
        $peakHourRow = collect($byHour)->sortByDesc('revenue')->first();
        $lowHourRow = collect($byHour)->sortBy('revenue')->first();

        // Penjualan per Hari (Senin..Minggu, only days inside period marked inPeriod)
        $inPeriodIso = [];
        for ($c = $startJkt; $c->lessThanOrEqualTo($effectiveEndJkt); $c = $c->addDay()) {
            $inPeriodIso[$c->dayOfWeekIso] = true;
        }
        $dayAgg = array_fill(1, 7, ['rev' => 0, 'cnt' => 0]);
        $paidForDays = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->get(['created_at', 'total_amount', 'refund_amount']);
        foreach ($paidForDays as $o) {
            $iso = CarbonImmutable::parse($o->created_at, 'UTC')->setTimezone('Asia/Jakarta')->dayOfWeekIso;
            $dayAgg[$iso]['rev'] += max(0, (int) $o->total_amount - (int) ($o->refund_amount ?? 0));
            $dayAgg[$iso]['cnt'] += 1;
        }
        $dayShortNames = [1 => 'Sen', 2 => 'Sel', 3 => 'Rab', 4 => 'Kam', 5 => 'Jum', 6 => 'Sab', 7 => 'Min'];
        $dayFullNames = [1 => 'Senin', 2 => 'Selasa', 3 => 'Rabu', 4 => 'Kamis', 5 => 'Jumat', 6 => 'Sabtu', 7 => 'Minggu'];
        $byDay = [];
        for ($iso = 1; $iso <= 7; $iso++) {
            $byDay[] = [
                'dayIndex' => $iso,
                'shortDay' => $dayShortNames[$iso],
                'day' => $dayFullNames[$iso],
                'revenue' => $dayAgg[$iso]['rev'],
                'orders' => $dayAgg[$iso]['cnt'],
                'inPeriod' => isset($inPeriodIso[$iso]),
            ];
        }
        $inPeriodDays = collect($byDay)->where('inPeriod', true);
        $peakDayRow = $inPeriodDays->sortByDesc('revenue')->first();
        $lowDayRow = $inPeriodDays->sortBy('revenue')->first();

        // Individual Transactions for Expandable Rows & Detail_Transaksi Export
        $txLimit = $filters['export'] ? 5000 : 1000;
        $txItemCounts = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.is_simulation', $isSimulation)
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc)
            ->selectRaw('order_items.order_id, COALESCE(SUM(order_items.quantity), 0) as item_cnt')
            ->groupBy('order_items.order_id')
            ->pluck('item_cnt', 'order_id');

        $txRaw = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->orderByDesc('created_at')
            ->limit($txLimit)
            ->get([
                'id', 'public_id', 'ticket_number', 'source',
                'payment_method', 'CreatedBy', 'total_amount', 'refund_amount', 'created_at',
            ]);

        $transactions = $txRaw->map(function ($r) use ($daysSpan, $txItemCounts) {
            $dtJkt = CarbonImmutable::parse($r->created_at, 'UTC')->setTimezone('Asia/Jakarta');
            if ($daysSpan === 1) {
                $bucketKey = $dtJkt->format('Y-m-d H:00');
            } elseif ($daysSpan <= 31) {
                $bucketKey = $dtJkt->format('Y-m-d');
            } elseif ($daysSpan <= 90) {
                $bucketKey = $dtJkt->startOfWeek(CarbonImmutable::MONDAY)->format('Y-m-d');
            } else {
                $bucketKey = $dtJkt->format('Y-m');
            }
            $txGross = (int) $r->total_amount;
            $txNet = max(0, $txGross - (int) ($r->refund_amount ?? 0));
            return [
                'id' => $r->id,
                'orderNumber' => $r->ticket_number ?: $r->public_id,
                'bucketKey' => $bucketKey,
                'dateTime' => $dtJkt->format('Y-m-d H:i'),
                'time' => $dtJkt->format('H:i'),
                'orderType' => $r->source === OrderSource::DineIn->value ? 'Dine In' : 'Takeaway',
                'paymentMethod' => strtoupper((string) $r->payment_method) === 'CASH' ? 'Cash' : 'QRIS',
                'cashier' => $r->CreatedBy ?: 'Kasir POS',
                'itemCount' => (int) ($txItemCounts[$r->id] ?? 0),
                'gross' => $txGross,
                'discount' => 0,
                'net' => $txNet,
                'paymentStatus' => 'Berhasil',
            ];
        })->all();

        $paginatedTable = $this->paginateCollection($filteredTableRows, $filters, 'date', 'desc');
        $paginatedTable['grandTotal'] = [
            'orders' => $cnt,
            'customers' => $guests,
            'productsSold' => $productsSold,
            'gross' => $gross,
            'discount' => $discountTotal,
            'net' => $net,
            'aov' => $aov,
            'deltaPct' => $this->deltaPct($net, $prevNet, $hasCompare),
        ];

        return [
            'kpis' => [
                'grossSales' => ['value' => $gross, 'prev' => $hasCompare ? $prevGross : null, 'deltaPct' => $this->deltaPct($gross, $prevGross, $hasCompare)],
                'netSales' => ['value' => $net, 'prev' => $hasCompare ? $prevNet : null, 'deltaPct' => $this->deltaPct($net, $prevNet, $hasCompare)],
                'orders' => ['value' => $cnt, 'prev' => $hasCompare ? $prevCnt : null, 'deltaPct' => $this->deltaPct($cnt, $prevCnt, $hasCompare)],
                'aov' => ['value' => $aov, 'prev' => $hasCompare ? $prevAov : null, 'deltaPct' => $this->deltaPct($aov, $prevAov, $hasCompare)],
                'discountTotal' => ['value' => $discountTotal, 'prev' => $hasCompare ? 0 : null, 'deltaPct' => $hasCompare ? 0.0 : null],
                'productsSold' => ['value' => $productsSold, 'prev' => $hasCompare ? $prevProducts : null, 'deltaPct' => $this->deltaPct($productsSold, $prevProducts, $hasCompare)],
                'customers' => ['value' => $guests, 'prev' => null, 'deltaPct' => null],
            ],
            'trend' => $trend,
            'byCategory' => $byCategory,
            'targetPerformance' => $targetPerformance,
            'byOrderType' => $byOrderType,
            'byHour' => $byHour,
            'hourSummary' => [
                'peak' => $peakHourRow,
                'lowest' => $lowHourRow,
            ],
            'byDay' => $byDay,
            'daySummary' => [
                'isMultiWeek' => $daysSpan > 7,
                'peak' => $peakDayRow,
                'lowest' => $lowDayRow,
            ],
            'transactions' => $transactions,
            'table' => $paginatedTable,
        ];
    }

    private function buildTransactionsTab(
        CarbonImmutable $startUtc,
        CarbonImmutable $endUtc,
        ?CarbonImmutable $compStartUtc,
        ?CarbonImmutable $compEndUtc,
        CarbonImmutable $startJkt,
        CarbonImmutable $endJkt,
        bool $isSimulation,
        array $filters
    ): array {
        $hasCompare = $compStartUtc !== null && $compEndUtc !== null;
        $nowJkt = CarbonImmutable::now('Asia/Jakarta');
        $effectiveEndJkt = $endJkt->min($nowJkt->startOfDay());
        if ($effectiveEndJkt->lessThan($startJkt)) {
            $effectiveEndJkt = $startJkt;
        }

        $computeCounts = function (CarbonImmutable $sUtc, CarbonImmutable $eUtc) use ($isSimulation, $filters): array {
            $row = $this->baseOrders($sUtc, $eUtc, $isSimulation, $filters)
                ->selectRaw("
                    COUNT(*) as total,
                    SUM(CASE WHEN orders.status = 'COMPLETED' THEN 1 ELSE 0 END) as completed,
                    SUM(CASE WHEN orders.status IN ('COOKING', 'READY', 'PENDING', 'PROCESSING') THEN 1 ELSE 0 END) as in_process,
                    SUM(CASE WHEN orders.status = 'CANCELLED' THEN 1 ELSE 0 END) as cancelled,
                    COALESCE(SUM(CASE WHEN orders.status = 'CANCELLED' THEN orders.total_amount ELSE 0 END), 0) as cancelled_amount,
                    SUM(CASE WHEN UPPER(orders.payment_status) = 'PAID' THEN 1 ELSE 0 END) as paid,
                    SUM(CASE WHEN UPPER(orders.payment_status) != 'PAID' THEN 1 ELSE 0 END) as unpaid
                ")
                ->first();

            $total = (int) ($row->total ?? 0);
            $completed = (int) ($row->completed ?? 0);
            $inProcess = (int) ($row->in_process ?? 0);
            $cancelled = (int) ($row->cancelled ?? 0);
            $cancelledAmount = (int) ($row->cancelled_amount ?? 0);
            $paid = (int) ($row->paid ?? 0);
            $unpaid = (int) ($row->unpaid ?? 0);

            return [
                'total' => $total,
                'completed' => $completed,
                'completedPct' => $total > 0 ? round(($completed / $total) * 100, 1) : 0.0,
                'inProcess' => $inProcess,
                'inProcessPct' => $total > 0 ? round(($inProcess / $total) * 100, 1) : 0.0,
                'cancelled' => $cancelled,
                'cancelledPct' => $total > 0 ? round(($cancelled / $total) * 100, 1) : 0.0,
                'cancelledAmount' => $cancelledAmount,
                'paid' => $paid,
                'paidPct' => $total > 0 ? round(($paid / $total) * 100, 1) : 0.0,
                'unpaid' => $unpaid,
                'unpaidPct' => $total > 0 ? round(($unpaid / $total) * 100, 1) : 0.0,
            ];
        };

        $cur = $computeCounts($startUtc, $endUtc);
        $prev = $hasCompare ? $computeCounts($compStartUtc, $compEndUtc) : null;

        // Adaptive transaction trend by bucket (hourly / daily / weekly / monthly)
        $daysSpan = max(1, (int) $startJkt->diffInDays($endJkt) + 1);
        $queryTxBuckets = function (CarbonImmutable $sUtc, CarbonImmutable $eUtc, string $expr) use ($isSimulation, $filters) {
            return $this->baseOrders($sUtc, $eUtc, $isSimulation, $filters)
                ->selectRaw("
                    {$expr} as k,
                    COUNT(*) as total,
                    SUM(CASE WHEN orders.status = 'COMPLETED' THEN 1 ELSE 0 END) as completed,
                    SUM(CASE WHEN orders.status IN ('COOKING', 'READY', 'PENDING', 'PROCESSING') THEN 1 ELSE 0 END) as in_process,
                    SUM(CASE WHEN orders.status = 'CANCELLED' THEN 1 ELSE 0 END) as cancelled,
                    SUM(CASE WHEN UPPER(orders.payment_status) != 'PAID' THEN 1 ELSE 0 END) as unpaid,
                    COALESCE(SUM(CASE WHEN orders.status = 'CANCELLED' THEN orders.total_amount ELSE 0 END), 0) as cancelled_amount
                ")
                ->groupByRaw($expr)
                ->get()
                ->keyBy('k');
        };

        $trend = [];
        if ($daysSpan === 1) {
            $hourExpr = $this->hourExpr();
            $curMap = $queryTxBuckets($startUtc, $endUtc, $hourExpr);
            $cmpMap = $hasCompare ? $queryTxBuckets($compStartUtc, $compEndUtc, $hourExpr) : collect();
            $maxHr = $startJkt->isSameDay($nowJkt) ? min(23, max(9, $nowJkt->hour)) : 23;
            for ($h = 9; $h <= $maxHr; $h++) {
                $r = $curMap->get($h);
                $cr = $cmpMap->get($h);
                $lbl = str_pad((string) $h, 2, '0', STR_PAD_LEFT).':00';
                $trend[] = [
                    'date' => $startJkt->format('Y-m-d').' '.$lbl,
                    'label' => $lbl,
                    'total' => (int) ($r->total ?? 0),
                    'completed' => (int) ($r->completed ?? 0),
                    'inProcess' => (int) ($r->in_process ?? 0),
                    'cancelled' => (int) ($r->cancelled ?? 0),
                    'unpaid' => (int) ($r->unpaid ?? 0),
                    'cancelledAmount' => (int) ($r->cancelled_amount ?? 0),
                    'compareTotal' => $hasCompare ? (int) ($cr->total ?? 0) : null,
                    'compareCompleted' => $hasCompare ? (int) ($cr->completed ?? 0) : null,
                    'compareInProcess' => $hasCompare ? (int) ($cr->in_process ?? 0) : null,
                    'compareCancelled' => $hasCompare ? (int) ($cr->cancelled ?? 0) : null,
                ];
            }
        } else {
            $dateExpr = $this->dateExpr();
            $curDaily = $queryTxBuckets($startUtc, $endUtc, $dateExpr);
            $cmpList = $hasCompare ? $queryTxBuckets($compStartUtc, $compEndUtc, $dateExpr)->sortKeys()->values() : collect();

            if ($daysSpan <= 31) {
                $idx = 0;
                for ($c = $startJkt; $c->lessThanOrEqualTo($effectiveEndJkt); $c = $c->addDay()) {
                    $key = $c->format('Y-m-d');
                    $r = $curDaily->get($key);
                    $cr = $cmpList->get($idx);
                    $trend[] = [
                        'date' => $key,
                        'label' => $c->format('d/m'),
                        'total' => (int) ($r->total ?? 0),
                        'completed' => (int) ($r->completed ?? 0),
                        'inProcess' => (int) ($r->in_process ?? 0),
                        'cancelled' => (int) ($r->cancelled ?? 0),
                        'unpaid' => (int) ($r->unpaid ?? 0),
                        'cancelledAmount' => (int) ($r->cancelled_amount ?? 0),
                        'compareTotal' => $hasCompare ? (int) ($cr->total ?? 0) : null,
                        'compareCompleted' => $hasCompare ? (int) ($cr->completed ?? 0) : null,
                        'compareInProcess' => $hasCompare ? (int) ($cr->in_process ?? 0) : null,
                        'compareCancelled' => $hasCompare ? (int) ($cr->cancelled ?? 0) : null,
                    ];
                    $idx++;
                }
            } else {
                $buckets = [];
                $cmpBuckets = [];
                $idx = 0;
                for ($c = $startJkt; $c->lessThanOrEqualTo($effectiveEndJkt); $c = $c->addDay()) {
                    $key = $c->format('Y-m-d');
                    $bKey = $daysSpan <= 90
                        ? $c->startOfWeek(CarbonImmutable::MONDAY)->format('Y-m-d')
                        : $c->format('Y-m');
                    $bLbl = $daysSpan <= 90
                        ? 'Mgg '.$c->startOfWeek(CarbonImmutable::MONDAY)->format('d/m')
                        : $c->locale('id')->translatedFormat('M Y');

                    if (! isset($buckets[$bKey])) {
                        $buckets[$bKey] = ['date' => $bKey, 'label' => $bLbl, 'total' => 0, 'completed' => 0, 'inProcess' => 0, 'cancelled' => 0, 'unpaid' => 0, 'cancelledAmount' => 0];
                        $cmpBuckets[$bKey] = ['total' => 0, 'completed' => 0, 'inProcess' => 0, 'cancelled' => 0];
                    }
                    $r = $curDaily->get($key);
                    $buckets[$bKey]['total'] += (int) ($r->total ?? 0);
                    $buckets[$bKey]['completed'] += (int) ($r->completed ?? 0);
                    $buckets[$bKey]['inProcess'] += (int) ($r->in_process ?? 0);
                    $buckets[$bKey]['cancelled'] += (int) ($r->cancelled ?? 0);
                    $buckets[$bKey]['unpaid'] += (int) ($r->unpaid ?? 0);
                    $buckets[$bKey]['cancelledAmount'] += (int) ($r->cancelled_amount ?? 0);
                    if ($hasCompare) {
                        $cr = $cmpList->get($idx);
                        $cmpBuckets[$bKey]['total'] += (int) ($cr->total ?? 0);
                        $cmpBuckets[$bKey]['completed'] += (int) ($cr->completed ?? 0);
                        $cmpBuckets[$bKey]['inProcess'] += (int) ($cr->in_process ?? 0);
                        $cmpBuckets[$bKey]['cancelled'] += (int) ($cr->cancelled ?? 0);
                    }
                    $idx++;
                }
                foreach ($buckets as $bKey => $b) {
                    $b['compareTotal'] = $hasCompare ? $cmpBuckets[$bKey]['total'] : null;
                    $b['compareCompleted'] = $hasCompare ? $cmpBuckets[$bKey]['completed'] : null;
                    $b['compareInProcess'] = $hasCompare ? $cmpBuckets[$bKey]['inProcess'] : null;
                    $b['compareCancelled'] = $hasCompare ? $cmpBuckets[$bKey]['cancelled'] : null;
                    $trend[] = $b;
                }
            }
        }

        // Actual Order Status Distribution (matches OrderStatus enum + any legacy DB statuses)
        $statusRaw = $this->baseOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->selectRaw('UPPER(orders.status) as st, COUNT(*) as cnt')
            ->groupByRaw('UPPER(orders.status)')
            ->get()
            ->keyBy('st');

        $statusCatalog = [
            'PENDING' => ['label' => 'Menunggu', 'color' => '#2563EB', 'optional' => true],
            'PROCESSING' => ['label' => 'Diproses', 'color' => '#7C3AED', 'optional' => true],
            'COOKING' => ['label' => 'Dimasak', 'color' => '#2563EB', 'optional' => false],
            'READY' => ['label' => 'Siap Saji', 'color' => '#D97706', 'optional' => false],
            'COMPLETED' => ['label' => 'Selesai', 'color' => '#059669', 'optional' => false],
            'CANCELLED' => ['label' => 'Dibatalkan', 'color' => '#DC2626', 'optional' => false],
        ];
        $orderStatusDistribution = [];
        foreach ($statusCatalog as $code => $meta) {
            $cnt = (int) ($statusRaw->get($code)->cnt ?? 0);
            if ($meta['optional'] && $cnt === 0) {
                continue;
            }
            $orderStatusDistribution[] = [
                'status' => $code,
                'label' => $meta['label'],
                'count' => $cnt,
                'pct' => $cur['total'] > 0 ? round(($cnt / $cur['total']) * 100, 1) : 0.0,
                'color' => $meta['color'],
            ];
        }

        // Actual Payment Status Distribution (separate dimension from Order Status)
        $payRaw = $this->baseOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->selectRaw('UPPER(orders.payment_status) as ps, COUNT(*) as cnt')
            ->groupByRaw('UPPER(orders.payment_status)')
            ->get()
            ->keyBy('ps');

        $paidCount = (int) ($payRaw->get('PAID')->cnt ?? 0);
        $unpaidCount = (int) ($payRaw->get('PENDING')->cnt ?? 0) + (int) ($payRaw->get('UNPAID')->cnt ?? 0);
        $failedCount = (int) ($payRaw->get('FAILED')->cnt ?? 0);
        $paymentStatusDistribution = [
            [
                'status' => 'PAID',
                'label' => 'Lunas',
                'count' => $paidCount,
                'pct' => $cur['total'] > 0 ? round(($paidCount / $cur['total']) * 100, 1) : 0.0,
                'color' => '#2563EB',
            ],
            [
                'status' => 'UNPAID',
                'label' => 'Belum Dibayar',
                'count' => $unpaidCount,
                'pct' => $cur['total'] > 0 ? round(($unpaidCount / $cur['total']) * 100, 1) : 0.0,
                'color' => '#7C3AED',
            ],
        ];
        if ($failedCount > 0) {
            $paymentStatusDistribution[] = [
                'status' => 'FAILED',
                'label' => 'Gagal',
                'count' => $failedCount,
                'pct' => $cur['total'] > 0 ? round(($failedCount / $cur['total']) * 100, 1) : 0.0,
                'color' => '#DC2626',
            ];
        }

        // Cancellation Analysis, Reasons (including Tidak Tercatat), & Cancelling Party
        $cancelReasonsRaw = $this->baseOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->where('orders.status', OrderStatus::Cancelled->value)
            ->selectRaw('orders.cancel_reason as raw_reason, COUNT(*) as cnt, COALESCE(SUM(orders.total_amount), 0) as amt')
            ->groupBy('orders.cancel_reason')
            ->get();

        $reasonMerged = [];
        foreach ($cancelReasonsRaw as $r) {
            $label = trim((string) ($r->raw_reason ?? '')) !== '' ? trim((string) $r->raw_reason) : 'Tidak Tercatat';
            if (! isset($reasonMerged[$label])) {
                $reasonMerged[$label] = ['reason' => $label, 'count' => 0, 'amount' => 0];
            }
            $reasonMerged[$label]['count'] += (int) $r->cnt;
            $reasonMerged[$label]['amount'] += (int) $r->amt;
        }
        $totalCancelledForPct = max(0, (int) $cur['cancelled']);
        $cancelReasons = collect($reasonMerged)
            ->sortByDesc('count')
            ->values()
            ->map(fn ($r) => [
                'reason' => $r['reason'],
                'count' => $r['count'],
                'amount' => $r['amount'],
                'pct' => $totalCancelledForPct > 0 ? round(($r['count'] / $totalCancelledForPct) * 100, 1) : 0.0,
            ])
            ->all();

        $customerCancelled = 0;
        $cashierCancelled = 0;
        $unknownActorCancelled = $totalCancelledForPct;
        if (\Illuminate\Support\Facades\Schema::hasColumn('orders', 'cancelled_by') && $totalCancelledForPct > 0) {
            $actorRows = $this->baseOrders($startUtc, $endUtc, $isSimulation, $filters)
                ->where('orders.status', OrderStatus::Cancelled->value)
                ->selectRaw('orders.cancelled_by as raw_actor, COUNT(*) as cnt')
                ->groupBy('orders.cancelled_by')
                ->get();
            $unknownActorCancelled = 0;
            foreach ($actorRows as $ar) {
                $actor = strtoupper(trim((string) ($ar->raw_actor ?? '')));
                $cnt = (int) $ar->cnt;
                if ($actor === 'CUSTOMER' || $actor === 'PELANGGAN') {
                    $customerCancelled += $cnt;
                } elseif ($actor === 'CASHIER' || $actor === 'KASIR' || $actor === 'ADMIN') {
                    $cashierCancelled += $cnt;
                } else {
                    $unknownActorCancelled += $cnt;
                }
            }
        }
        $cancelActors = [
            [
                'actor' => 'CUSTOMER',
                'label' => 'Pelanggan',
                'count' => $customerCancelled,
                'pct' => $totalCancelledForPct > 0 ? round(($customerCancelled / $totalCancelledForPct) * 100, 1) : 0.0,
                'color' => '#3B82F6',
            ],
            [
                'actor' => 'CASHIER',
                'label' => 'Kasir',
                'count' => $cashierCancelled,
                'pct' => $totalCancelledForPct > 0 ? round(($cashierCancelled / $totalCancelledForPct) * 100, 1) : 0.0,
                'color' => '#F59E0B',
            ],
            [
                'actor' => 'UNKNOWN',
                'label' => 'Tidak Tercatat',
                'count' => $unknownActorCancelled,
                'pct' => $totalCancelledForPct > 0 ? round(($unknownActorCancelled / $totalCancelledForPct) * 100, 1) : 0.0,
                'color' => '#94A3B8',
            ],
        ];

        $cancellationAnalysis = [
            'totalCancelled' => $cur['cancelled'],
            'cancellationRatePct' => $cur['cancelledPct'],
            'cancelledAmount' => $cur['cancelledAmount'],
            'unrealizedRevenue' => $cur['cancelledAmount'],
            'trend' => array_map(fn ($t) => [
                'date' => $t['date'],
                'label' => $t['label'],
                'count' => $t['cancelled'],
                'amount' => $t['cancelledAmount'],
            ], $trend),
            'reasons' => $cancelReasons,
            'actors' => $cancelActors,
        ];

        // Transaction History Table + Paginated Expandable Details
        $query = $this->baseOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->leftJoin('restaurant_tables', 'restaurant_tables.id', '=', 'orders.restaurant_table_id')
            ->select([
                'orders.id', 'orders.public_id', 'orders.ticket_number', 'orders.source',
                'orders.customer_name', 'orders.CreatedBy as cashier', 'orders.payment_method',
                'orders.payment_status', 'orders.status', 'orders.subtotal', 'orders.total_amount',
                'orders.notes', 'orders.cancel_reason', 'orders.cancelled_by', 'orders.cancelled_at',
                'orders.created_at', 'orders.accepted_at', 'orders.cooking_at', 'orders.ready_at',
                'orders.completed_at', 'orders.updated_at', 'restaurant_tables.number as table_number',
            ]);

        if ($filters['search'] !== '') {
            $term = '%'.$filters['search'].'%';
            $query->where(function (Builder $q) use ($term) {
                $q->where('orders.public_id', 'like', $term)
                    ->orWhere('orders.ticket_number', 'like', $term)
                    ->orWhere('orders.customer_name', 'like', $term)
                    ->orWhere('orders.CreatedBy', 'like', $term)
                    ->orWhere('restaurant_tables.number', 'like', $term);
            });
        }

        $fmtJkt = static fn ($ts) => $ts ? CarbonImmutable::parse($ts, 'UTC')->setTimezone('Asia/Jakarta')->format('Y-m-d H:i') : null;
        $fmtTime = static fn ($ts) => $ts ? CarbonImmutable::parse($ts, 'UTC')->setTimezone('Asia/Jakarta')->format('H:i:s') : null;

        $rows = $query->orderByDesc('orders.id')->limit($filters['export'] ? 5000 : 1000)->get()->map(function ($r) use ($fmtJkt, $fmtTime) {
            $statusUpper = strtoupper((string) $r->status);
            $payUpper = strtoupper((string) $r->payment_status);
            $timeline = [];
            if ($r->created_at) {
                $timeline[] = ['key' => 'CREATED', 'label' => 'Pesanan Dibuat', 'time' => $fmtTime($r->created_at), 'dateTime' => $fmtJkt($r->created_at)];
            }
            if ($r->accepted_at) {
                $timeline[] = ['key' => 'ACCEPTED', 'label' => 'Diterima Kasir', 'time' => $fmtTime($r->accepted_at), 'dateTime' => $fmtJkt($r->accepted_at)];
            }
            if ($r->cooking_at) {
                $timeline[] = ['key' => 'COOKING', 'label' => 'Dimasak', 'time' => $fmtTime($r->cooking_at), 'dateTime' => $fmtJkt($r->cooking_at)];
            }
            if ($r->ready_at) {
                $timeline[] = ['key' => 'READY', 'label' => 'Siap Saji', 'time' => $fmtTime($r->ready_at), 'dateTime' => $fmtJkt($r->ready_at)];
            }
            if ($r->completed_at) {
                $timeline[] = ['key' => 'COMPLETED', 'label' => 'Selesai', 'time' => $fmtTime($r->completed_at), 'dateTime' => $fmtJkt($r->completed_at)];
            }
            $cancelTs = $r->cancelled_at ?: ($r->updated_at ?: $r->created_at);
            if ($statusUpper === OrderStatus::Cancelled->value) {
                $timeline[] = ['key' => 'CANCELLED', 'label' => 'Dibatalkan', 'time' => $fmtTime($cancelTs), 'dateTime' => $fmtJkt($cancelTs)];
            }

            $actorRaw = strtoupper(trim((string) ($r->cancelled_by ?? '')));
            $actorLabel = $statusUpper === OrderStatus::Cancelled->value
                ? ($actorRaw === 'CUSTOMER' || $actorRaw === 'PELANGGAN'
                    ? 'Pelanggan'
                    : ($actorRaw === 'CASHIER' || $actorRaw === 'KASIR' || $actorRaw === 'ADMIN' ? 'Kasir' : 'Tidak Tercatat'))
                : '';

            return [
                'id' => $r->id,
                'txId' => 'PAY-'.$r->public_id,
                'orderId' => $r->ticket_number ?: $r->public_id,
                'createdAt' => $fmtJkt($r->created_at),
                'dateOnly' => $r->created_at ? CarbonImmutable::parse($r->created_at, 'UTC')->setTimezone('Asia/Jakarta')->format('Y-m-d') : '',
                'timeOnly' => $fmtTime($r->created_at) ?? '',
                'customerName' => $r->customer_name ?: '-',
                'orderType' => $r->source === OrderSource::DineIn->value ? 'Dine In' : 'Takeaway',
                'tableNumber' => $r->source === OrderSource::DineIn->value ? ($r->table_number ?: '-') : '-',
                'cashier' => $r->cashier ?: '-',
                'paymentMethod' => strtoupper((string) $r->payment_method),
                'subtotal' => (int) ($r->subtotal ?? $r->total_amount),
                'discount' => 0,
                'totalAmount' => (int) $r->total_amount,
                'paidAmount' => $payUpper === 'PAID' ? (int) $r->total_amount : 0,
                'orderStatus' => $statusUpper,
                'paymentStatus' => $payUpper,
                'notes' => $r->notes ?? '',
                'cancelReason' => $statusUpper === OrderStatus::Cancelled->value ? ($r->cancel_reason ?: 'Tidak Tercatat') : '',
                'cancelledBy' => $actorLabel,
                'cancelledAt' => $statusUpper === OrderStatus::Cancelled->value ? ($fmtJkt($cancelTs) ?? 'Tidak Tercatat') : '',
                'cancelNote' => '',
                'previousStatus' => $statusUpper === OrderStatus::Cancelled->value ? 'Tidak Tercatat' : '',
                'itemCount' => 0,
                'timeline' => $timeline,
                'items' => [],
            ];
        })->all();

        $paginated = $this->paginateCollection($rows, $filters, 'createdAt', 'desc');
        $pageOrderIds = array_column($paginated['rows'], 'id');
        if (! empty($pageOrderIds)) {
            $allOrderItems = collect();
            foreach (array_chunk($pageOrderIds, 500) as $chunkIds) {
                $chunkRows = DB::table('order_items')
                    ->leftJoin('menu_items', 'menu_items.id', '=', 'order_items.menu_item_id')
                    ->whereIn('order_items.order_id', $chunkIds)
                    ->where(function (Builder $w) {
                        $w->where('order_items.IsDeleted', 0)->orWhereNull('order_items.IsDeleted');
                    })
                    ->orderBy('order_items.id')
                    ->get([
                        'order_items.order_id', 'order_items.name', 'order_items.quantity',
                        'order_items.unit_price', 'order_items.selected_variants', 'order_items.notes',
                        'menu_items.category_id as raw_cat',
                    ]);
                $allOrderItems = $allOrderItems->concat($chunkRows);
            }
            $itemsByOrder = $allOrderItems->groupBy('order_id');

            foreach ($paginated['rows'] as &$row) {
                $ordItems = $itemsByOrder->get($row['id'], collect());
                $qtySum = 0;
                $row['items'] = $ordItems->map(function ($it) use (&$qtySum) {
                    $variants = [];
                    if (is_string($it->selected_variants) && $it->selected_variants !== '') {
                        $decoded = json_decode($it->selected_variants, true);
                        if (is_array($decoded)) {
                            $variants = array_values(array_filter(array_map('strval', $decoded)));
                        }
                    }
                    $qty = (int) $it->quantity;
                    $qtySum += $qty;
                    $unitPrice = (int) $it->unit_price;
                    return [
                        'name' => $it->name,
                        'category' => $this->mapCategoryLabel($it->raw_cat),
                        'quantity' => $qty,
                        'unitPrice' => $unitPrice,
                        'subtotal' => $qty * $unitPrice,
                        'variants' => $variants,
                        'notes' => $it->notes ?? '',
                    ];
                })->all();
                $row['itemCount'] = $qtySum;
            }
            unset($row);
        }

        return [
            'kpis' => [
                ...$cur,
                'prev' => $prev,
                'totalDeltaPct' => $hasCompare ? $this->deltaPct($cur['total'], $prev['total'], true) : null,
                'completedDeltaPct' => $hasCompare ? $this->deltaPct($cur['completed'], $prev['completed'], true) : null,
                'inProcessDeltaPct' => $hasCompare ? $this->deltaPct($cur['inProcess'], $prev['inProcess'], true) : null,
                'cancelledDeltaPct' => $hasCompare ? $this->deltaPct($cur['cancelled'], $prev['cancelled'], true) : null,
                'unpaidDeltaPct' => $hasCompare ? $this->deltaPct($cur['unpaid'], $prev['unpaid'], true) : null,
            ],
            'trend' => $trend,
            'orderStatusDistribution' => $orderStatusDistribution,
            'paymentStatusDistribution' => $paymentStatusDistribution,
            'statusDistribution' => array_map(fn ($s) => ['label' => $s['label'], 'count' => $s['count']], $orderStatusDistribution),
            'cancellationAnalysis' => $cancellationAnalysis,
            'table' => $paginated,
        ];
    }

    private function buildMenuTab(CarbonImmutable $startUtc, CarbonImmutable $endUtc, bool $isSimulation, array $filters): array
    {
        $query = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->leftJoin('menu_items', 'menu_items.id', '=', 'order_items.menu_item_id')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $q) {
                $q->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value);

        if ($filters['category'] !== 'ALL' && isset(self::CATEGORY_MAP[strtolower($filters['category'])])) {
            $query->whereIn('menu_items.category_id', self::CATEGORY_MAP[strtolower($filters['category'])]);
        }
        if ($filters['search'] !== '') {
            $query->where('order_items.name', 'like', '%'.$filters['search'].'%');
        }

        $raw = $query
            ->selectRaw('order_items.name, MAX(menu_items.category_id) as raw_cat, MAX(menu_items.details) as raw_details, COALESCE(SUM(order_items.quantity), 0) as qty, COALESCE(SUM(order_items.quantity * order_items.unit_price), 0) as revenue')
            ->groupBy('order_items.name')
            ->orderByDesc('qty')
            ->get();

        $totalQty = (int) $raw->sum('qty');
        $totalRev = max(1, (int) $raw->sum('revenue'));

        $mapCatLabel = function (?string $rawCat): string {
            $c = strtolower((string) $rawCat);
            foreach (self::CATEGORY_MAP as $canon => $ids) {
                if (in_array($c, $ids, true)) {
                    return ucfirst($canon);
                }
            }
            return $rawCat ? ucfirst($rawCat) : 'Lainnya';
        };

        $rows = $raw->values()->map(function ($r, $i) use ($totalRev, $mapCatLabel) {
            $qty = (int) $r->qty;
            $rev = (int) $r->revenue;
            $details = is_string($r->raw_details) ? json_decode($r->raw_details, true) : (is_array($r->raw_details) ? $r->raw_details : []);
            $image = is_array($details) && ! empty($details['image']) ? $details['image'] : null;
            return [
                'rank' => $i + 1,
                'name' => $r->name,
                'image' => $image,
                'category' => $mapCatLabel($r->raw_cat),
                'avgPrice' => $qty > 0 ? (int) round($rev / $qty) : 0,
                'qty' => $qty,
                'revenue' => $rev,
                'contributionPct' => round(($rev / $totalRev) * 100, 1),
            ];
        })->all();

        $topItem = $rows[0] ?? null;
        $lowestItem = count($rows) > 0 ? $rows[count($rows) - 1] : null;
        $topRevItem = collect($rows)->sortByDesc('revenue')->first();

        $byCategory = collect($rows)->groupBy('category')->map(fn ($grp, $cat) => [
            'category' => $cat,
            'qty' => $grp->sum('qty'),
            'revenue' => $grp->sum('revenue'),
        ])->values()->all();

        return [
            'kpis' => [
                'totalSold' => $totalQty,
                'topMenu' => $topItem ? $topItem['name'] : '—',
                'topMenuImage' => $topItem['image'] ?? null,
                'lowMenu' => $lowestItem ? $lowestItem['name'] : '—',
                'lowMenuImage' => $lowestItem['image'] ?? null,
                'highestRevMenu' => $topRevItem ? $topRevItem['name'] : '—',
                'highestRevMenuImage' => $topRevItem['image'] ?? null,
            ],
            'byCategory' => $byCategory,
            'ranking' => array_slice($rows, 0, 10),
            'table' => $this->paginateCollection($rows, $filters, 'qty', 'desc'),
        ];
    }

    private function buildPaymentsTab(CarbonImmutable $startUtc, CarbonImmutable $endUtc, CarbonImmutable $startJkt, CarbonImmutable $endJkt, bool $isSimulation, array $filters): array
    {
        $paid = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->whereIn(DB::raw('UPPER(payment_method)'), ['CASH', 'QRIS']);

        $agg = (clone $paid)
            ->selectRaw('UPPER(payment_method) as method, COUNT(*) as cnt, COALESCE(SUM(total_amount), 0) as amount')
            ->groupByRaw('UPPER(payment_method)')
            ->get()
            ->keyBy('method');

        $cashAmt = (int) ($agg->get('CASH')->amount ?? 0);
        $cashCnt = (int) ($agg->get('CASH')->cnt ?? 0);
        $qrisAmt = (int) ($agg->get('QRIS')->amount ?? 0);
        $qrisCnt = (int) ($agg->get('QRIS')->cnt ?? 0);

        $dateExpr = $this->dateExpr();
        $trendRaw = (clone $paid)
            ->selectRaw("{$dateExpr} as date, UPPER(payment_method) as method, COALESCE(SUM(total_amount), 0) as amount")
            ->groupByRaw("{$dateExpr}, UPPER(payment_method)")
            ->orderBy('date')
            ->get();

        $trendMap = [];
        foreach ($trendRaw as $r) {
            $trendMap[$r->date][$r->method] = (int) $r->amount;
        }
        $trend = [];
        for ($c = $startJkt; $c->lessThanOrEqualTo($endJkt); $c = $c->addDay()) {
            $d = $c->format('Y-m-d');
            $trend[] = [
                'label' => $c->format('d/m'),
                'cash' => $trendMap[$d]['CASH'] ?? 0,
                'qris' => $trendMap[$d]['QRIS'] ?? 0,
            ];
        }

        $rows = (clone $paid)
            ->orderByDesc('id')
            ->limit($filters['export'] ? 5000 : 1000)
            ->get(['id', 'public_id', 'ticket_number', 'payment_method', 'payment_status', 'total_amount', 'refund_amount', 'created_at'])
            ->map(fn ($r) => [
                'id' => $r->id,
                'txId' => 'PAY-'.$r->public_id,
                'orderId' => $r->ticket_number ?: $r->public_id,
                'createdAt' => CarbonImmutable::parse($r->created_at, 'UTC')->setTimezone('Asia/Jakarta')->format('Y-m-d H:i'),
                'method' => strtoupper((string) $r->payment_method) === 'CASH' ? 'Cash' : 'QRIS',
                'paymentStatus' => 'PAID',
                'amount' => (int) $r->total_amount,
                'refund' => (int) ($r->refund_amount ?? 0),
                'net' => max(0, (int) $r->total_amount - (int) ($r->refund_amount ?? 0)),
            ])
            ->all();

        return [
            'kpis' => [
                'totalPaidAmount' => $cashAmt + $qrisAmt,
                'cashAmount' => $cashAmt,
                'qrisAmount' => $qrisAmt,
                'cashCount' => $cashCnt,
                'qrisCount' => $qrisCnt,
            ],
            'trend' => $trend,
            'table' => $this->paginateCollection($rows, $filters, 'createdAt', 'desc'),
        ];
    }

    private function buildTablesTab(CarbonImmutable $startUtc, CarbonImmutable $endUtc, bool $isSimulation, array $filters): array
    {
        $tables = DB::table('restaurant_tables')->whereNull('deleted_at')->orderBy('number')->get();
        $dineOrders = $this->baseOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->where('source', OrderSource::DineIn->value)
            ->whereNotNull('restaurant_table_id')
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->get(['restaurant_table_id', 'total_amount', 'guest_count', 'created_at', 'completed_at']);

        $byTable = $dineOrders->groupBy('restaurant_table_id');
        $allDurations = [];
        $rows = [];

        foreach ($tables as $t) {
            $list = $byTable->get($t->id, collect());
            $durs = [];
            foreach ($list as $o) {
                if ($o->created_at && $o->completed_at) {
                    $c = strtotime((string) $o->created_at);
                    $e = strtotime((string) $o->completed_at);
                    if ($c !== false && $e !== false && $e >= $c) {
                        $d = ($e - $c) / 60;
                        $durs[] = $d;
                        $allDurations[] = $d;
                    }
                }
            }
            $rows[] = [
                'id' => $t->id,
                'tableNumber' => $t->number,
                'currentStatus' => $t->status,
                'usageCount' => $list->count(),
                'guests' => (int) $list->sum('guest_count'),
                'revenue' => (int) $list->sum('total_amount'),
                'avgDurationMin' => count($durs) > 0 ? round(array_sum($durs) / count($durs), 1) : null,
            ];
        }

        $hourExpr = $this->hourExpr();
        $hourly = $this->baseOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->where('source', OrderSource::DineIn->value)
            ->selectRaw("{$hourExpr} as hr, COUNT(*) as cnt")
            ->groupByRaw($hourExpr)
            ->orderBy('hr')
            ->get()
            ->map(fn ($r) => ['hour' => str_pad((string) $r->hr, 2, '0', STR_PAD_LEFT).':00', 'count' => (int) $r->cnt])
            ->all();

        $sortedByUsage = collect($rows)->sortByDesc('usageCount')->values();
        $mostUsed = $sortedByUsage->first();
        $leastUsed = $sortedByUsage->last();

        return [
            'kpis' => [
                'totalUsage' => $dineOrders->count(),
                'occupancyPct' => $tables->count() > 0 ? round(($tables->where('status', 'occupied')->count() / $tables->count()) * 100, 1) : 0,
                'avgDurationMin' => count($allDurations) > 0 ? round(array_sum($allDurations) / count($allDurations), 1) : null,
                'mostUsedTable' => $mostUsed ? 'Meja '.$mostUsed['tableNumber'] : '—',
                'leastUsedTable' => $leastUsed ? 'Meja '.$leastUsed['tableNumber'] : '—',
            ],
            'frequency' => $rows,
            'hourly' => $hourly,
            'table' => $this->paginateCollection($rows, $filters, 'usageCount', 'desc'),
        ];
    }

    private function buildServiceTab(
        CarbonImmutable $startUtc,
        CarbonImmutable $endUtc,
        ?CarbonImmutable $compStartUtc,
        ?CarbonImmutable $compEndUtc,
        CarbonImmutable $startJkt,
        CarbonImmutable $endJkt,
        bool $isSimulation,
        array $filters
    ): array {
        $compTarget = max(1, (int) (DB::table('report_settings')->where('key', 'service_target_completion_min')->value('value') ?? 15));

        $calc = function (CarbonImmutable $s, CarbonImmutable $e) use ($isSimulation, $filters, $compTarget) {
            $orders = $this->baseOrders($s, $e, $isSimulation, $filters)
                ->where('status', '!=', OrderStatus::Cancelled->value)
                ->get(['id', 'public_id', 'ticket_number', 'source', 'status', 'created_at', 'accepted_at', 'cooking_at', 'ready_at', 'completed_at']);

            $cArr = [];
            $kArr = [];
            $tArr = [];
            $rows = [];

            foreach ($orders as $o) {
                $cMs = $o->created_at ? strtotime((string) $o->created_at) : false;
                $aMs = $o->accepted_at ? strtotime((string) $o->accepted_at) : false;
                $kMs = $o->cooking_at ? strtotime((string) $o->cooking_at) : false;
                $rMs = $o->ready_at ? strtotime((string) $o->ready_at) : false;
                $dMs = $o->completed_at ? strtotime((string) $o->completed_at) : false;

                $cMin = ($cMs && $aMs && $aMs >= $cMs) ? round(($aMs - $cMs) / 60, 1) : null;
                $kMin = ($kMs && $rMs && $rMs >= $kMs) ? round(($rMs - $kMs) / 60, 1) : null;
                $tMin = (strtoupper((string) $o->status) === OrderStatus::Completed->value && $cMs && $dMs && $dMs >= $cMs)
                    ? round(($dMs - $cMs) / 60, 1)
                    : null;

                if ($cMin !== null) $cArr[] = $cMin;
                if ($kMin !== null) $kArr[] = $kMin;
                if ($tMin !== null) $tArr[] = $tMin;

                $rows[] = [
                    'id' => $o->id,
                    'orderId' => $o->ticket_number ?: $o->public_id,
                    'createdAt' => CarbonImmutable::parse($o->created_at, 'UTC')->setTimezone('Asia/Jakarta')->format('Y-m-d H:i'),
                    'dateKey' => CarbonImmutable::parse($o->created_at, 'UTC')->setTimezone('Asia/Jakarta')->format('Y-m-d'),
                    'orderType' => $o->source === OrderSource::DineIn->value ? 'Dine In' : 'Takeaway',
                    'cashierMin' => $cMin,
                    'kitchenMin' => $kMin,
                    'totalMin' => $tMin,
                    'slaStatus' => $tMin === null ? 'Belum Selesai' : ($tMin > $compTarget ? 'Terlambat' : 'Tepat Waktu'),
                ];
            }

            $avg = static fn (array $a): ?float => count($a) > 0 ? round(array_sum($a) / count($a), 1) : null;
            $lateCount = count($tArr) > 0 ? count(array_filter($tArr, static fn ($v) => $v > $compTarget)) : null;
            $onTimePct = (count($tArr) > 0 && $lateCount !== null) ? round(((count($tArr) - $lateCount) / count($tArr)) * 100, 1) : null;

            return [
                'cashierAvgMin' => $avg($cArr),
                'kitchenAvgMin' => $avg($kArr),
                'completionAvgMin' => $avg($tArr),
                'lateCount' => $lateCount,
                'onTimePct' => $onTimePct,
                'rows' => $rows,
            ];
        };

        $cur = $calc($startUtc, $endUtc);
        $hasCompare = $compStartUtc !== null && $compEndUtc !== null;
        $prev = $hasCompare ? $calc($compStartUtc, $compEndUtc) : null;

        $grouped = collect($cur['rows'])->groupBy('dateKey');
        $trend = [];
        for ($c = $startJkt; $c->lessThanOrEqualTo($endJkt); $c = $c->addDay()) {
            $d = $c->format('Y-m-d');
            $dayRows = $grouped->get($d, collect());
            $cVals = $dayRows->pluck('cashierMin')->filter(fn ($v) => $v !== null);
            $kVals = $dayRows->pluck('kitchenMin')->filter(fn ($v) => $v !== null);
            $tVals = $dayRows->pluck('totalMin')->filter(fn ($v) => $v !== null);
            $trend[] = [
                'label' => $c->format('d/m'),
                'cashierMin' => $cVals->count() ? round($cVals->avg(), 1) : 0,
                'kitchenMin' => $kVals->count() ? round($kVals->avg(), 1) : 0,
                'totalMin' => $tVals->count() ? round($tVals->avg(), 1) : 0,
            ];
        }

        return [
            'kpis' => [
                'cashierAvgMin' => $cur['cashierAvgMin'],
                'kitchenAvgMin' => $cur['kitchenAvgMin'],
                'completionAvgMin' => $cur['completionAvgMin'],
                'lateCount' => $cur['lateCount'],
                'onTimePct' => $cur['onTimePct'],
                'prevCompletionAvgMin' => $prev['completionAvgMin'] ?? null,
            ],
            'trend' => $trend,
            'table' => $this->paginateCollection($cur['rows'], $filters, 'createdAt', 'desc'),
        ];
    }

    private function buildCustomersTab(CarbonImmutable $startUtc, CarbonImmutable $endUtc, CarbonImmutable $startJkt, CarbonImmutable $endJkt, bool $isSimulation, array $filters): array
    {
        $paid = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->leftJoin('restaurant_tables', 'restaurant_tables.id', '=', 'orders.restaurant_table_id')
            ->select(['orders.id', 'orders.public_id', 'orders.ticket_number', 'orders.customer_name', 'orders.source', 'orders.guest_count', 'orders.total_amount', 'orders.created_at', 'restaurant_tables.number as table_number']);

        $all = $paid->orderByDesc('orders.id')->get();
        $totalGuests = (int) $all->sum(fn ($r) => (int) ($r->guest_count ?? 0));
        $totalRev = (int) $all->sum('total_amount');
        $days = max(1, (int) $startJkt->diffInDays($endJkt) + 1);

        $dineGuests = (int) $all->where('source', OrderSource::DineIn->value)->sum(fn ($r) => (int) ($r->guest_count ?? 0));
        $takeGuests = max(0, $totalGuests - $dineGuests);

        $dateExpr = $this->dateExpr();
        $trendRaw = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->selectRaw("{$dateExpr} as date, COALESCE(SUM(COALESCE(guest_count, 0)), 0) as guests")
            ->groupByRaw($dateExpr)
            ->orderBy('date')
            ->get()
            ->keyBy('date');

        $trend = [];
        for ($c = $startJkt; $c->lessThanOrEqualTo($endJkt); $c = $c->addDay()) {
            $d = $c->format('Y-m-d');
            $trend[] = ['label' => $c->format('d/m'), 'guests' => (int) ($trendRaw->get($d)->guests ?? 0)];
        }

        $hourExpr = $this->hourExpr();
        $hourly = $this->paidOrders($startUtc, $endUtc, $isSimulation, $filters)
            ->selectRaw("{$hourExpr} as hr, COALESCE(SUM(COALESCE(guest_count, 0)), 0) as guests")
            ->groupByRaw($hourExpr)
            ->orderBy('hr')
            ->get()
            ->map(fn ($r) => ['hour' => str_pad((string) $r->hr, 2, '0', STR_PAD_LEFT).':00', 'guests' => (int) $r->guests])
            ->all();

        $rows = $all->take($filters['export'] ? 5000 : 1000)->map(function ($r) {
            $g = (int) ($r->guest_count ?? 0);
            $amt = (int) $r->total_amount;
            return [
                'id' => $r->id,
                'orderId' => $r->ticket_number ?: $r->public_id,
                'createdAt' => CarbonImmutable::parse($r->created_at, 'UTC')->setTimezone('Asia/Jakarta')->format('Y-m-d H:i'),
                'customerName' => $r->customer_name ?: '-',
                'orderType' => $r->source === OrderSource::DineIn->value ? 'Dine In' : 'Takeaway',
                'tableNumber' => $r->table_number ?: '-',
                'guestCount' => $g > 0 ? $g : null,
                'totalAmount' => $amt,
                'avgPerGuest' => $g > 0 ? (int) round($amt / $g) : null,
            ];
        })->all();

        return [
            'kpis' => [
                'totalGuests' => $totalGuests,
                'avgGuestsPerDay' => round($totalGuests / $days, 1),
                'avgSpendPerGuest' => $totalGuests > 0 ? (int) round($totalRev / $totalGuests) : null,
                'dineInGuests' => $dineGuests,
                'takeawayGuests' => $takeGuests,
            ],
            'trend' => $trend,
            'hourly' => $hourly,
            'table' => $this->paginateCollection($rows, $filters, 'createdAt', 'desc'),
        ];
    }
}
