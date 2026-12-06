<?php

namespace App\Http\Controllers;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\RestaurantTable;
use Carbon\CarbonImmutable;
use Database\Seeders\SimulationOrderSeeder;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ReportController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        if ($request->input('view') === 'history') {
            return $this->historyIndex($request);
        }
        if ($request->input('view') === 'analytics') {
            return response()->json(app(\App\Services\ReportAnalyticsService::class)->handle($request));
        }

        $nowJakarta = CarbonImmutable::now('Asia/Jakarta');
        $todayStr = $nowJakarta->format('Y-m-d');

        $validated = $request->validate([
            'period' => ['sometimes', Rule::in(['today', 'yesterday', 'week', 'month', 'year', 'all', 'custom'])],
            'offset' => ['sometimes', 'integer', 'max:0', 'min:-500'],
            'start' => ['sometimes', 'date_format:Y-m-d'],
            'end' => ['sometimes', 'date_format:Y-m-d'],
            'compare' => ['sometimes', Rule::in(['auto', 'previous', 'none', 'custom'])],
            'compare_start' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'compare_end' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'category' => ['sometimes', 'string', 'max:80'],
            'mode' => ['sometimes', Rule::in(['production', 'simulation'])],
        ]);

        $isLocal = app()->environment('local');
        $isSimulation = $isLocal && (($validated['mode'] ?? 'production') === 'simulation');
        $categoryFilter = $validated['category'] ?? 'ALL';

        if ($isSimulation) {
            return response()->json(app(\App\Services\DashboardSimulationService::class)->buildPayload($categoryFilter));
        }

        $periodType = $validated['period'] ?? 'today';
        $offset = (int) ($validated['offset'] ?? 0);
        if ($periodType === 'yesterday') {
            $periodType = 'today';
            $offset = -1;
        }

        [$startJakarta, $endJakarta, $canGoForward] = $this->resolvePeriodRange(
            $periodType,
            $offset,
            $validated['start'] ?? $todayStr,
            $validated['end'] ?? $todayStr,
            $nowJakarta,
            $isSimulation
        );

        if ($startJakarta->greaterThan($endJakarta)) {
            throw ValidationException::withMessages([
                'start' => 'Tanggal mulai tidak boleh lebih besar dari tanggal selesai.',
            ]);
        }

        // Determine if primary period is currently in progress
        $periodEndExclusive = $endJakarta->addDay()->startOfDay();
        $isInProgress = $nowJakarta->greaterThanOrEqualTo($startJakarta) && $nowJakarta->lessThan($periodEndExclusive);
        $primaryQueryEndJakarta = $isInProgress ? $nowJakarta : $periodEndExclusive;

        $compareMode = $validated['compare'] ?? 'auto';
        if ($compareMode === 'previous') {
            $compareMode = 'auto';
        }
        if ($periodType === 'all' && $compareMode === 'auto') {
            $compareMode = 'none';
        }

        [$compareStart, $compareEnd, $compareQueryEndJakarta] = $this->resolveCompareRange(
            $compareMode,
            $periodType,
            $startJakarta,
            $endJakarta,
            $isInProgress,
            $nowJakarta,
            $validated['compare_start'] ?? null,
            $validated['compare_end'] ?? null
        );

        $startUtc = $startJakarta->utc();
        $endUtc = $primaryQueryEndJakarta->utc();

        $primaryMetrics = $this->computePeriodMetrics($startUtc, $endUtc, $isSimulation);
        $hasCompare = $compareStart !== null && $compareEnd !== null && $compareQueryEndJakarta !== null;
        $compareMetrics = $hasCompare
            ? $this->computePeriodMetrics($compareStart->utc(), $compareQueryEndJakarta->utc(), $isSimulation)
            : ['revenue' => 0, 'ordersCount' => 0, 'customers' => 0, 'recordedGuestOrders' => 0];

        $tablesSummary = $this->computeTableAvailability();
        $liveOrders = $this->computeLiveOrders($isSimulation);
        $salesChart = $this->computeSalesChart(
            $periodType,
            $startJakarta,
            $endJakarta,
            $primaryQueryEndJakarta,
            $compareStart,
            $compareEnd,
            $compareQueryEndJakarta,
            $isInProgress,
            $nowJakarta,
            $isSimulation
        );
        $dineInVsTakeaway = $this->computeDineInVsTakeaway($startUtc, $endUtc, $isSimulation);
        $paymentMethods = $this->computePaymentMethods($startUtc, $endUtc, $isSimulation);

        $activeDayCount = max(1, (int) $startJakarta->diffInDays($isInProgress ? $nowJakarta->startOfDay() : $endJakarta) + 1);
        $salesTarget = $this->computeSalesTarget($primaryMetrics['revenue'], $activeDayCount);
        $topMenus = $this->computeTopMenus($startUtc, $endUtc, $isSimulation, $categoryFilter);
        $operational = $this->computeOperationalSummary($startUtc, $endUtc, $isSimulation);
        $servicePerformance = $this->computeServicePerformance($endJakarta, $isSimulation);

        return response()->json([
            'period' => [
                'type' => $periodType,
                'offset' => $offset,
                'canGoForward' => $canGoForward,
                'isInProgress' => $isInProgress,
                'start' => $startJakarta->format('Y-m-d'),
                'end' => $endJakarta->format('Y-m-d'),
                'compareMode' => $compareMode,
                'compareStart' => $compareStart?->format('Y-m-d'),
                'compareEnd' => $compareEnd?->format('Y-m-d'),
                'timezone' => 'Asia/Jakarta',
            ],
            'meta' => [
                'isLocal' => $isLocal,
                'mode' => $isSimulation ? 'simulation' : 'production',
                'simulationCount' => $isLocal ? Order::query()->where('is_simulation', true)->count() : 0,
                'productionCount' => Order::query()->where('is_simulation', false)->count(),
                'operatingHours' => config('restaurant.operating_hours', ['start' => 9, 'end' => 23]),
            ],
            'summary' => [
                'revenue' => $primaryMetrics['revenue'],
                'revenuePrev' => $compareMetrics['revenue'],
                'revenueDeltaPct' => $this->percentDelta($primaryMetrics['revenue'], $compareMetrics['revenue'], $hasCompare),
                'ordersCount' => $primaryMetrics['ordersCount'],
                'ordersPrev' => $compareMetrics['ordersCount'],
                'ordersDeltaPct' => $this->percentDelta($primaryMetrics['ordersCount'], $compareMetrics['ordersCount'], $hasCompare),
                'tables' => $tablesSummary,
                'customers' => $primaryMetrics['customers'],
                'customersPrev' => $compareMetrics['customers'],
                'customersDeltaPct' => $this->percentDelta($primaryMetrics['customers'], $compareMetrics['customers'], $hasCompare),
                'recordedGuestOrders' => $primaryMetrics['recordedGuestOrders'],
            ],
            'liveOrders' => $liveOrders,
            'salesChart' => $salesChart,
            'dineInVsTakeaway' => $dineInVsTakeaway,
            'paymentMethods' => $paymentMethods,
            'salesTarget' => $salesTarget,
            'topMenus' => $topMenus,
            'operational' => $operational,
            'servicePerformance' => $servicePerformance,
        ]);
    }

    public function updateTarget(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'dailyTarget' => ['nullable', 'integer', 'min:0', 'max:1000000000'],
        ]);

        $value = $validated['dailyTarget'] ?? null;
        $staffName = $request->attributes->get('staff')?->name ?? 'admin';

        if ($value === null || (int) $value === 0) {
            DB::table('report_settings')->where('key', 'daily_sales_target')->delete();
            return response()->json(['message' => 'Target penjualan harian dihapus.', 'dailyTarget' => null]);
        }

        DB::table('report_settings')->updateOrInsert(
            ['key' => 'daily_sales_target'],
            ['value' => (string) ((int) $value), 'updated_by' => $staffName, 'updated_at' => now(), 'created_at' => now()]
        );

        return response()->json(['message' => 'Target penjualan harian berhasil disimpan.', 'dailyTarget' => (int) $value]);
    }

    public function seedSimulation(): JsonResponse
    {
        if (! app()->environment('local')) {
            abort(403, 'Simulasi data hanya diizinkan pada environment development.');
        }

        (new SimulationOrderSeeder())->run();

        return response()->json([
            'message' => 'Data simulasi 2 tahun berhasil dibuat.',
            'simulationCount' => Order::query()->where('is_simulation', true)->count(),
        ], 201);
    }

    public function clearSimulation(): JsonResponse
    {
        if (! app()->environment('local')) {
            abort(403, 'Pembersihan simulasi hanya diizinkan pada environment development.');
        }

        $deleted = Order::query()->where('is_simulation', true)->delete();

        return response()->json([
            'message' => "Berhasil membersihkan {$deleted} transaksi simulasi tanpa memengaruhi data produksi.",
            'simulationCount' => 0,
        ]);
    }

    private function resolvePeriodRange(
        string $type,
        int $offset,
        string $startStr,
        string $endStr,
        CarbonImmutable $nowJakarta,
        bool $isSimulation
    ): array {
        $todayStart = $nowJakarta->startOfDay();

        if ($type === 'today') {
            $day = $todayStart->addDays($offset);
            return [$day, $day, $offset < 0];
        }

        if ($type === 'week') {
            $weekStart = $todayStart->startOfWeek(CarbonImmutable::MONDAY)->addWeeks($offset);
            $weekEnd = $weekStart->endOfWeek(CarbonImmutable::SUNDAY)->startOfDay();
            return [$weekStart, $weekEnd, $offset < 0];
        }

        if ($type === 'month') {
            $monthStart = $todayStart->startOfMonth()->addMonths($offset);
            $monthEnd = $monthStart->endOfMonth()->startOfDay();
            return [$monthStart, $monthEnd, $offset < 0];
        }

        if ($type === 'year') {
            $yearStart = $todayStart->startOfYear()->addYears($offset);
            $yearEnd = $yearStart->endOfYear()->startOfDay();
            return [$yearStart, $yearEnd, $offset < 0];
        }

        if ($type === 'all') {
            $firstCreated = DB::table('orders')
                ->where('is_simulation', $isSimulation)
                ->where(function (Builder $q) {
                    $q->where('IsDeleted', 0)->orWhereNull('IsDeleted');
                })
                ->min('created_at');

            $firstYearStart = $firstCreated
                ? CarbonImmutable::parse($firstCreated, 'UTC')->setTimezone('Asia/Jakarta')->startOfYear()
                : $todayStart->startOfYear();

            return [$firstYearStart, $todayStart, false];
        }

        $customStart = CarbonImmutable::createFromFormat('!Y-m-d', $startStr, 'Asia/Jakarta')->startOfDay();
        $customEnd = CarbonImmutable::createFromFormat('!Y-m-d', $endStr, 'Asia/Jakarta')->startOfDay();
        if ($customEnd->greaterThan($todayStart)) {
            $customEnd = $todayStart;
        }
        if ($customStart->greaterThan($customEnd)) {
            $customStart = $customEnd;
        }

        return [$customStart, $customEnd, false];
    }

    private function resolveCompareRange(
        string $compareMode,
        string $periodType,
        CarbonImmutable $startJakarta,
        CarbonImmutable $endJakarta,
        bool $isInProgress,
        CarbonImmutable $nowJakarta,
        ?string $compareStartStr,
        ?string $compareEndStr
    ): array {
        if ($compareMode === 'none') {
            return [null, null, null];
        }

        if ($compareMode === 'custom' && $compareStartStr && $compareEndStr) {
            $cStart = CarbonImmutable::createFromFormat('!Y-m-d', $compareStartStr, 'Asia/Jakarta')->startOfDay();
            $cEnd = CarbonImmutable::createFromFormat('!Y-m-d', $compareEndStr, 'Asia/Jakarta')->startOfDay();
            if ($cStart->greaterThan($cEnd)) {
                [$cStart, $cEnd] = [$cEnd, $cStart];
            }
            return [$cStart, $cEnd, $cEnd->addDay()->startOfDay()];
        }

        // Auto comparison
        [$cStart, $cEnd] = match ($periodType) {
            'today' => [$startJakarta->subDay(), $endJakarta->subDay()],
            'week' => [$startJakarta->subWeek(), $endJakarta->subWeek()],
            'month' => [$startJakarta->subMonthNoOverflow()->startOfMonth(), $startJakarta->subMonthNoOverflow()->endOfMonth()->startOfDay()],
            'year' => [$startJakarta->subYear()->startOfYear(), $startJakarta->subYear()->endOfYear()->startOfDay()],
            default => (function () use ($startJakarta, $endJakarta) {
                $spanDays = (int) $startJakarta->diffInDays($endJakarta) + 1;
                return [$startJakarta->subDays($spanDays), $startJakarta->subDay()];
            })(),
        };

        $cEndExclusive = $cEnd->addDay()->startOfDay();
        if ($isInProgress) {
            $elapsedSec = max(0, (int) $startJakarta->diffInSeconds($nowJakarta));
            $elapsedEnd = $cStart->addSeconds($elapsedSec);
            if ($elapsedEnd->lessThan($cEndExclusive)) {
                $cEndExclusive = $elapsedEnd;
            }
        }

        return [$cStart, $cEnd, $cEndExclusive];
    }

    private function baseOrdersQuery(CarbonImmutable $startUtc, CarbonImmutable $endUtc, bool $isSimulation): Builder
    {
        return DB::table('orders')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $q) {
                $q->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc);
    }

    private function computePeriodMetrics(CarbonImmutable $startUtc, CarbonImmutable $endUtc, bool $isSimulation): array
    {
        $revRow = $this->baseOrdersQuery($startUtc, $endUtc, $isSimulation)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->selectRaw('COALESCE(SUM(GREATEST(0, CAST(orders.total_amount AS SIGNED) - CAST(COALESCE(orders.refund_amount, 0) AS SIGNED))), 0) as net_revenue')
            ->first();

        $orderRow = $this->baseOrdersQuery($startUtc, $endUtc, $isSimulation)
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->selectRaw('COUNT(*) as orders_count, COALESCE(SUM(orders.guest_count), 0) as customers_count, SUM(CASE WHEN orders.guest_count IS NOT NULL THEN 1 ELSE 0 END) as recorded_guests')
            ->first();

        return [
            'revenue' => (int) ($revRow->net_revenue ?? 0),
            'ordersCount' => (int) ($orderRow->orders_count ?? 0),
            'customers' => (int) ($orderRow->customers_count ?? 0),
            'recordedGuestOrders' => (int) ($orderRow->recorded_guests ?? 0),
        ];
    }

    private function percentDelta(int $current, int $previous, bool $enabled): ?float
    {
        if (! $enabled) {
            return null;
        }
        if ($previous <= 0) {
            return $current > 0 ? 100.0 : 0.0;
        }

        $pct = (($current - $previous) / $previous) * 100;
        return is_finite($pct) ? round($pct, 1) : 0.0;
    }

    private function computeTableAvailability(): array
    {
        $tables = RestaurantTable::query()->whereNull('deleted_at')->get(['id', 'status']);
        $totalActive = $tables->count();
        $available = $tables->where('status', 'available')->count();
        $occupied = $totalActive - $available;

        return [
            'totalActive' => $totalActive,
            'available' => $available,
            'occupied' => $occupied,
            'occupancyPct' => $totalActive > 0 ? (int) round(($occupied / $totalActive) * 100) : 0,
        ];
    }

    private function computeLiveOrders(bool $isSimulation): array
    {
        $nowJakarta = CarbonImmutable::now('Asia/Jakarta');
        $todayStartUtc = $nowJakarta->startOfDay()->utc();
        $todayEndUtc = $nowJakarta->startOfDay()->addDay()->utc();

        $activeOrders = Order::query()
            ->with(['items:id,order_id,quantity,ready', 'restaurantTable:id,number'])
            ->where('is_simulation', $isSimulation)
            ->where(function ($q) {
                $q->where('IsDeleted', 0)->orWhereNull('IsDeleted');
            })
            ->whereIn('status', [OrderStatus::Cooking->value, OrderStatus::Ready->value])
            ->orderByDesc('id')
            ->get();

        $buckets = ['incoming' => [], 'accepted' => [], 'kitchen' => [], 'ready' => []];

        foreach ($activeOrders as $order) {
            $summary = [
                'id' => $order->public_id,
                'orderNumber' => $order->ticket_number ?: $order->public_id,
                'source' => $order->source?->value ?? (string) $order->source,
                'tableNumber' => $order->restaurantTable?->number,
                'customerName' => $order->customer_name,
                'paymentStatus' => strtoupper((string) $order->payment_status),
                'totalAmount' => (int) $order->total_amount,
                'itemCount' => (int) $order->items->sum('quantity'),
                'createdAt' => $order->created_at?->toISOString(),
            ];

            if ($order->status === OrderStatus::Ready) {
                $buckets['ready'][] = $summary;
                continue;
            }

            if (strtoupper((string) $order->payment_status) !== 'PAID') {
                $buckets['incoming'][] = $summary;
            } elseif ($order->items->contains('ready', true)) {
                $buckets['kitchen'][] = $summary;
            } else {
                $buckets['accepted'][] = $summary;
            }
        }

        $completedQuery = Order::query()
            ->withSum('items as total_items', 'quantity')
            ->with('restaurantTable:id,number')
            ->where('is_simulation', $isSimulation)
            ->where(function ($q) {
                $q->where('IsDeleted', 0)->orWhereNull('IsDeleted');
            })
            ->where('status', OrderStatus::Completed->value)
            ->where('created_at', '>=', $todayStartUtc)
            ->where('created_at', '<', $todayEndUtc);

        $completedCount = (clone $completedQuery)->count();
        $completedToday = (clone $completedQuery)->orderByDesc('id')->limit(25)->get();

        return [
            'incoming' => ['count' => count($buckets['incoming']), 'orders' => array_slice($buckets['incoming'], 0, 25)],
            'accepted' => ['count' => count($buckets['accepted']), 'orders' => array_slice($buckets['accepted'], 0, 25)],
            'kitchen' => ['count' => count($buckets['kitchen']), 'orders' => array_slice($buckets['kitchen'], 0, 25)],
            'ready' => ['count' => count($buckets['ready']), 'orders' => array_slice($buckets['ready'], 0, 25)],
            'completedToday' => [
                'count' => $completedCount,
                'orders' => $completedToday->map(fn (Order $o) => [
                    'id' => $o->public_id,
                    'orderNumber' => $o->ticket_number ?: $o->public_id,
                    'source' => $o->source?->value ?? (string) $o->source,
                    'tableNumber' => $o->restaurantTable?->number,
                    'customerName' => $o->customer_name,
                    'paymentStatus' => strtoupper((string) $o->payment_status),
                    'totalAmount' => (int) $o->total_amount,
                    'itemCount' => (int) ($o->total_items ?? 0),
                    'createdAt' => $o->created_at?->toISOString(),
                ])->all(),
            ],
        ];
    }

    private function computeSalesChart(
        string $periodType,
        CarbonImmutable $startJakarta,
        CarbonImmutable $endJakarta,
        CarbonImmutable $primaryQueryEndJakarta,
        ?CarbonImmutable $compareStart,
        ?CarbonImmutable $compareEnd,
        ?CarbonImmutable $compareQueryEndJakarta,
        bool $isInProgress,
        CarbonImmutable $nowJakarta,
        bool $isSimulation
    ): array {
        $spanDays = (int) $startJakarta->diffInDays($endJakarta) + 1;
        $granularity = match (true) {
            $periodType === 'today' || $spanDays === 1 => 'hourly',
            $periodType === 'week' || $periodType === 'month' || $spanDays <= 62 => 'daily',
            $periodType === 'year' || $spanDays <= 366 => 'monthly',
            default => 'yearly',
        };

        $driver = DB::connection()->getDriverName();
        $hasCompare = $compareStart !== null && $compareEnd !== null && $compareQueryEndJakarta !== null;

        if ($granularity === 'hourly') {
            $opStart = (int) config('restaurant.operating_hours.start', 9);
            $opEnd = (int) config('restaurant.operating_hours.end', 23);
            $hourExpr = $driver === 'sqlite'
                ? "CAST(strftime('%H', datetime(orders.created_at, '+7 hours')) AS INTEGER)"
                : 'HOUR(DATE_ADD(orders.created_at, INTERVAL 7 HOUR))';

            $primaryBuckets = $this->queryChartBuckets($startJakarta->utc(), $primaryQueryEndJakarta->utc(), $hourExpr, $isSimulation);
            $compareBuckets = $hasCompare
                ? $this->queryChartBuckets($compareStart->utc(), $compareQueryEndJakarta->utc(), $hourExpr, $isSimulation)
                : collect();

            $offHoursCount = 0;
            $offHoursRevenue = 0;
            foreach ($primaryBuckets as $hr => $vals) {
                if ((int) $hr < $opStart || (int) $hr >= $opEnd) {
                    $offHoursCount += $vals['orders'];
                    $offHoursRevenue += $vals['revenue'];
                }
            }

            $currentHour = (int) $nowJakarta->hour;
            $points = [];
            for ($h = $opStart; $h < $opEnd; $h++) {
                $isFutureHour = $isInProgress && $h > $currentHour;
                $label = str_pad((string) $h, 2, '0', STR_PAD_LEFT).':00';
                $rangeLabel = $label.'–'.str_pad((string) ($h + 1), 2, '0', STR_PAD_LEFT).':00 WIB';
                $p = $primaryBuckets->get($h);
                $c = $hasCompare ? $compareBuckets->get($h) : null;

                $points[] = [
                    'label' => $label,
                    'primaryDate' => $startJakarta->format('d M Y').' ('.$rangeLabel.')',
                    'compareDate' => $hasCompare ? $compareStart->format('d M Y').' ('.$rangeLabel.')' : null,
                    'revenue' => $isFutureHour ? null : (int) ($p['revenue'] ?? 0),
                    'compareRevenue' => (! $hasCompare || $isFutureHour) ? null : (int) ($c['revenue'] ?? 0),
                    'orders' => $isFutureHour ? null : (int) ($p['orders'] ?? 0),
                    'compareOrders' => (! $hasCompare || $isFutureHour) ? null : (int) ($c['orders'] ?? 0),
                    'items' => $isFutureHour ? null : (int) ($p['items'] ?? 0),
                    'compareItems' => (! $hasCompare || $isFutureHour) ? null : (int) ($c['items'] ?? 0),
                ];
            }

            return [
                'granularity' => 'hourly',
                'offHours' => ['count' => $offHoursCount, 'revenue' => $offHoursRevenue],
                'points' => $points,
            ];
        }

        if ($granularity === 'daily') {
            $dateExpr = $driver === 'sqlite'
                ? "date(orders.created_at, '+7 hours')"
                : 'DATE(DATE_ADD(orders.created_at, INTERVAL 7 HOUR))';

            $primaryBuckets = $this->queryChartBuckets($startJakarta->utc(), $primaryQueryEndJakarta->utc(), $dateExpr, $isSimulation);
            $compareBuckets = $hasCompare
                ? $this->queryChartBuckets($compareStart->utc(), $compareQueryEndJakarta->utc(), $dateExpr, $isSimulation)
                : collect();

            $dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
            $points = [];
            for ($i = 0; $i < $spanDays; $i++) {
                $pDateObj = $startJakarta->addDays($i);
                $isFutureDay = $isInProgress && $pDateObj->greaterThan($nowJakarta->startOfDay());
                $pDate = $pDateObj->format('Y-m-d');
                $cDateObj = $hasCompare ? $compareStart->addDays($i) : null;
                $cDate = ($cDateObj && ! $cDateObj->greaterThan($compareEnd)) ? $cDateObj->format('Y-m-d') : null;

                $p = $primaryBuckets->get($pDate);
                $c = $cDate ? $compareBuckets->get($cDate) : null;

                $label = $periodType === 'week'
                    ? $dayNames[(int) $pDateObj->dayOfWeek].' '.$pDateObj->format('d')
                    : $pDateObj->format('d/m');

                $points[] = [
                    'label' => $label,
                    'primaryDate' => $pDateObj->format('d M Y'),
                    'compareDate' => $cDateObj ? $cDateObj->format('d M Y') : null,
                    'revenue' => $isFutureDay ? null : (int) ($p['revenue'] ?? 0),
                    'compareRevenue' => (! $hasCompare || $isFutureDay || ! $cDate) ? null : (int) ($c['revenue'] ?? 0),
                    'orders' => $isFutureDay ? null : (int) ($p['orders'] ?? 0),
                    'compareOrders' => (! $hasCompare || $isFutureDay || ! $cDate) ? null : (int) ($c['orders'] ?? 0),
                    'items' => $isFutureDay ? null : (int) ($p['items'] ?? 0),
                    'compareItems' => (! $hasCompare || $isFutureDay || ! $cDate) ? null : (int) ($c['items'] ?? 0),
                ];
            }

            return ['granularity' => 'daily', 'offHours' => null, 'points' => $points];
        }

        if ($granularity === 'monthly') {
            $monthExpr = $driver === 'sqlite'
                ? "strftime('%Y-%m', datetime(orders.created_at, '+7 hours'))"
                : "DATE_FORMAT(DATE_ADD(orders.created_at, INTERVAL 7 HOUR), '%Y-%m')";

            $primaryBuckets = $this->queryChartBuckets($startJakarta->utc(), $primaryQueryEndJakarta->utc(), $monthExpr, $isSimulation);
            $compareBuckets = $hasCompare
                ? $this->queryChartBuckets($compareStart->utc(), $compareQueryEndJakarta->utc(), $monthExpr, $isSimulation)
                : collect();

            $monthNames = [1 => 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
            $points = [];
            $cursor = $startJakarta->startOfMonth();
            $endMonth = $endJakarta->startOfMonth();
            $compCursor = $hasCompare ? $compareStart->startOfMonth() : null;

            while ($cursor->lessThanOrEqualTo($endMonth)) {
                $isFutureMonth = $isInProgress && $cursor->greaterThan($nowJakarta->startOfMonth());
                $pKey = $cursor->format('Y-m');
                $cKey = ($compCursor && ! $compCursor->greaterThan($compareEnd->startOfMonth())) ? $compCursor->format('Y-m') : null;
                $p = $primaryBuckets->get($pKey);
                $c = $cKey ? $compareBuckets->get($cKey) : null;

                $points[] = [
                    'label' => $monthNames[(int) $cursor->month],
                    'primaryDate' => $monthNames[(int) $cursor->month].' '.$cursor->year,
                    'compareDate' => $compCursor ? $monthNames[(int) $compCursor->month].' '.$compCursor->year : null,
                    'revenue' => $isFutureMonth ? null : (int) ($p['revenue'] ?? 0),
                    'compareRevenue' => (! $hasCompare || $isFutureMonth || ! $cKey) ? null : (int) ($c['revenue'] ?? 0),
                    'orders' => $isFutureMonth ? null : (int) ($p['orders'] ?? 0),
                    'compareOrders' => (! $hasCompare || $isFutureMonth || ! $cKey) ? null : (int) ($c['orders'] ?? 0),
                    'items' => $isFutureMonth ? null : (int) ($p['items'] ?? 0),
                    'compareItems' => (! $hasCompare || $isFutureMonth || ! $cKey) ? null : (int) ($c['items'] ?? 0),
                ];

                $cursor = $cursor->addMonth();
                if ($compCursor) {
                    $compCursor = $compCursor->addMonth();
                }
            }

            return ['granularity' => 'monthly', 'offHours' => null, 'points' => $points];
        }

        // Yearly granularity (All time or > 366 days)
        $yearExpr = $driver === 'sqlite'
            ? "CAST(strftime('%Y', datetime(orders.created_at, '+7 hours')) AS INTEGER)"
            : 'YEAR(DATE_ADD(orders.created_at, INTERVAL 7 HOUR))';

        $primaryBuckets = $this->queryChartBuckets($startJakarta->utc(), $primaryQueryEndJakarta->utc(), $yearExpr, $isSimulation);
        $points = [];
        for ($y = (int) $startJakarta->year; $y <= (int) $endJakarta->year; $y++) {
            $p = $primaryBuckets->get($y);
            $points[] = [
                'label' => (string) $y,
                'primaryDate' => 'Tahun '.$y,
                'compareDate' => null,
                'revenue' => (int) ($p['revenue'] ?? 0),
                'compareRevenue' => null,
                'orders' => (int) ($p['orders'] ?? 0),
                'compareOrders' => null,
                'items' => (int) ($p['items'] ?? 0),
                'compareItems' => null,
            ];
        }

        return ['granularity' => 'yearly', 'offHours' => null, 'points' => $points];
    }

    private function queryChartBuckets(CarbonImmutable $startUtc, CarbonImmutable $endUtc, string $groupExpr, bool $isSimulation)
    {
        $orderAgg = $this->baseOrdersQuery($startUtc, $endUtc, $isSimulation)
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->selectRaw("{$groupExpr} as bucket, COUNT(*) as orders_count, COALESCE(SUM(CASE WHEN UPPER(orders.payment_status) = 'PAID' THEN GREATEST(0, CAST(orders.total_amount AS SIGNED) - CAST(COALESCE(orders.refund_amount, 0) AS SIGNED)) ELSE 0 END), 0) as revenue")
            ->groupByRaw($groupExpr)
            ->get()
            ->keyBy('bucket');

        $itemAgg = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $q) {
                $q->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc)
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->selectRaw("{$groupExpr} as bucket, COALESCE(SUM(order_items.quantity), 0) as items_count")
            ->groupByRaw($groupExpr)
            ->get()
            ->keyBy('bucket');

        $merged = collect();
        foreach ($orderAgg as $key => $row) {
            $merged->put($key, [
                'orders' => (int) $row->orders_count,
                'revenue' => (int) $row->revenue,
                'items' => (int) ($itemAgg->get($key)->items_count ?? 0),
            ]);
        }

        return $merged;
    }

    private function computeDineInVsTakeaway(CarbonImmutable $startUtc, CarbonImmutable $endUtc, bool $isSimulation): array
    {
        $rows = $this->baseOrdersQuery($startUtc, $endUtc, $isSimulation)
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->selectRaw("CASE WHEN orders.source = ? THEN 'dine_in' ELSE 'takeaway' END as kind, COUNT(*) as orders_count, COALESCE(SUM(CASE WHEN UPPER(orders.payment_status) = 'PAID' THEN GREATEST(0, CAST(orders.total_amount AS SIGNED) - CAST(COALESCE(orders.refund_amount, 0) AS SIGNED)) ELSE 0 END), 0) as revenue, COALESCE(SUM(orders.guest_count), 0) as customers_count, SUM(CASE WHEN orders.guest_count IS NOT NULL THEN 1 ELSE 0 END) as recorded_guests", [OrderSource::DineIn->value])
            ->groupBy('kind')
            ->get()
            ->keyBy('kind');

        $dine = $rows->get('dine_in');
        $take = $rows->get('takeaway');

        $dineCount = (int) ($dine->orders_count ?? 0);
        $takeCount = (int) ($take->orders_count ?? 0);
        $totalOrders = $dineCount + $takeCount;

        return [
            'totalOrders' => $totalOrders,
            'dineIn' => [
                'count' => $dineCount,
                'percentage' => $totalOrders > 0 ? round(($dineCount / $totalOrders) * 100, 1) : 0.0,
                'revenue' => (int) ($dine->revenue ?? 0),
                'customers' => (int) ($dine->customers_count ?? 0),
                'hasGuestData' => ((int) ($dine->recorded_guests ?? 0)) > 0,
            ],
            'takeaway' => [
                'count' => $takeCount,
                'percentage' => $totalOrders > 0 ? round(($takeCount / $totalOrders) * 100, 1) : 0.0,
                'revenue' => (int) ($take->revenue ?? 0),
                'customers' => (int) ($take->customers_count ?? 0),
                'hasGuestData' => ((int) ($take->recorded_guests ?? 0)) > 0,
            ],
        ];
    }

    private function computePaymentMethods(CarbonImmutable $startUtc, CarbonImmutable $endUtc, bool $isSimulation): array
    {
        $rows = $this->baseOrdersQuery($startUtc, $endUtc, $isSimulation)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->selectRaw('UPPER(orders.payment_method) as method, COUNT(*) as tx_count, COALESCE(SUM(GREATEST(0, CAST(orders.total_amount AS SIGNED) - CAST(COALESCE(orders.refund_amount, 0) AS SIGNED))), 0) as total_amount')
            ->groupByRaw('UPPER(orders.payment_method)')
            ->get()
            ->keyBy('method');

        $methods = ['QRIS', 'CASH'];
        if ($rows->has('EDC') && (int) $rows->get('EDC')->tx_count > 0) {
            $methods[] = 'EDC';
        }

        $totalAmount = 0;
        $totalCount = 0;
        foreach ($methods as $m) {
            $totalAmount += (int) ($rows->get($m)->total_amount ?? 0);
            $totalCount += (int) ($rows->get($m)->tx_count ?? 0);
        }

        $items = [];
        foreach ($methods as $m) {
            $r = $rows->get($m);
            $amt = (int) ($r->total_amount ?? 0);
            $cnt = (int) ($r->tx_count ?? 0);
            $items[] = [
                'method' => $m,
                'amount' => $amt,
                'count' => $cnt,
                'amountPct' => $totalAmount > 0 ? round(($amt / $totalAmount) * 100, 1) : 0.0,
                'countPct' => $totalCount > 0 ? round(($cnt / $totalCount) * 100, 1) : 0.0,
            ];
        }

        return ['totalAmount' => $totalAmount, 'totalCount' => $totalCount, 'items' => $items];
    }

    private function computeSalesTarget(int $realization, int $dayCount): array
    {
        $row = DB::table('report_settings')->where('key', 'daily_sales_target')->first();
        $dailyTarget = ($row && is_numeric($row->value) && (int) $row->value > 0) ? (int) $row->value : null;

        if (! $dailyTarget) {
            return ['configured' => false, 'dailyTarget' => null, 'periodTarget' => null, 'realization' => $realization, 'percentage' => 0.0, 'difference' => 0];
        }

        $periodTarget = $dailyTarget * max(1, $dayCount);
        $percentage = round(($realization / $periodTarget) * 100, 1);

        return ['configured' => true, 'dailyTarget' => $dailyTarget, 'periodTarget' => $periodTarget, 'realization' => $realization, 'percentage' => $percentage, 'difference' => $realization - $periodTarget];
    }

    private function computeTopMenus(CarbonImmutable $startUtc, CarbonImmutable $endUtc, bool $isSimulation, string $category): array
    {
        $categories = [
            ['id' => 'makanan', 'label' => 'Makanan'],
            ['id' => 'minuman', 'label' => 'Minuman'],
            ['id' => 'cemilan', 'label' => 'Cemilan'],
            ['id' => 'combat', 'label' => 'Combat'],
        ];

        $categoryMap = [
            'makanan' => ['mie', 'makanan'],
            'minuman' => ['minuman', 'beverages'],
            'cemilan' => ['camilan', 'snack', 'cemilan'],
            'combat' => ['combat', 'kombo'],
        ];

        $itemsByCategory = [
            'ALL' => $this->queryTopMenuItems($startUtc, $endUtc, $isSimulation, 'ALL', $categoryMap),
        ];
        foreach ($categories as $cat) {
            $catId = $cat['id'];
            $itemsByCategory[$catId] = $this->queryTopMenuItems($startUtc, $endUtc, $isSimulation, $catId, $categoryMap);
        }

        $items = $itemsByCategory[$category]
            ?? $this->queryTopMenuItems($startUtc, $endUtc, $isSimulation, $category, $categoryMap);

        return [
            'categories' => $categories,
            'items' => $items,
            'itemsByCategory' => $itemsByCategory,
        ];
    }

    private function queryTopMenuItems(
        CarbonImmutable $startUtc,
        CarbonImmutable $endUtc,
        bool $isSimulation,
        string $category,
        array $categoryMap
    ): array {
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

        if ($category !== 'ALL') {
            $matchedIds = $categoryMap[strtolower($category)] ?? [$category];
            $query->whereIn('menu_items.category_id', $matchedIds);
        }

        $rows = $query
            ->selectRaw('order_items.name, COALESCE(SUM(order_items.quantity), 0) as total_qty, COALESCE(SUM(order_items.quantity * order_items.unit_price), 0) as total_revenue, MAX(menu_items.details) as details_json')
            ->groupBy('order_items.name')
            ->orderByDesc('total_qty')
            ->orderByDesc('total_revenue')
            ->limit(5)
            ->get();

        $maxQty = max(1, (int) ($rows->first()->total_qty ?? 1));

        return $rows->values()->map(function ($row, $idx) use ($maxQty) {
            $details = $row->details_json ? json_decode($row->details_json, true) : [];
            return [
                'rank' => $idx + 1,
                'name' => $row->name,
                'image' => $details['image'] ?? null,
                'quantitySold' => (int) $row->total_qty,
                'totalRevenue' => (int) $row->total_revenue,
                'barPct' => (int) round(((int) $row->total_qty / $maxQty) * 100),
            ];
        })->all();
    }

    private function computeServicePerformance(CarbonImmutable $targetJakarta, bool $isSimulation): array
    {
        $todayStartUtc = $targetJakarta->startOfDay()->utc();
        $todayEndUtc = $targetJakarta->endOfDay()->utc();

        $settings = DB::table('report_settings')
            ->whereIn('key', [
                'service_target_cashier_min',
                'service_target_kitchen_min',
                'service_target_completion_min',
            ])
            ->pluck('value', 'key');

        $cashierTarget = max(1, (int) ($settings->get('service_target_cashier_min') ?? 2));
        $kitchenTarget = max(1, (int) ($settings->get('service_target_kitchen_min') ?? 10));
        $completionTarget = max(1, (int) ($settings->get('service_target_completion_min') ?? 15));

        $rows = DB::table('orders')
            ->where('is_simulation', $isSimulation)
            ->where(function (Builder $q) {
                $q->where('IsDeleted', 0)->orWhereNull('IsDeleted');
            })
            ->where('created_at', '>=', $todayStartUtc)
            ->where('created_at', '<=', $todayEndUtc)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->get(['id', 'status', 'created_at', 'accepted_at', 'cooking_at', 'ready_at', 'completed_at']);

        $cashierDurations = [];
        $kitchenDurations = [];
        $completionDurations = [];

        foreach ($rows as $row) {
            $createdMs = $row->created_at ? strtotime((string) $row->created_at) : false;
            $acceptedMs = $row->accepted_at ? strtotime((string) $row->accepted_at) : false;
            $cookingMs = $row->cooking_at ? strtotime((string) $row->cooking_at) : false;
            $readyMs = $row->ready_at ? strtotime((string) $row->ready_at) : false;
            $completedMs = $row->completed_at ? strtotime((string) $row->completed_at) : false;

            if ($createdMs !== false && $acceptedMs !== false && $acceptedMs >= $createdMs) {
                $cashierDurations[] = ($acceptedMs - $createdMs) / 60;
            }
            if ($cookingMs !== false && $readyMs !== false && $readyMs >= $cookingMs) {
                $kitchenDurations[] = ($readyMs - $cookingMs) / 60;
            }
            if (strtoupper((string) $row->status) === OrderStatus::Completed->value && $createdMs !== false && $completedMs !== false && $completedMs >= $createdMs) {
                $completionDurations[] = ($completedMs - $createdMs) / 60;
            }
        }

        $avg = static fn (array $arr): ?float => count($arr) > 0 ? round(array_sum($arr) / count($arr), 1) : null;
        $validCompletedCount = count($completionDurations);
        $lateCount = $validCompletedCount > 0
            ? count(array_filter($completionDurations, static fn ($m) => $m > $completionTarget))
            : null;
        $latePct = ($validCompletedCount > 0 && $lateCount !== null)
            ? round(($lateCount / $validCompletedCount) * 100, 1)
            : null;

        return [
            'cashierAvgMin' => $avg($cashierDurations),
            'kitchenAvgMin' => $avg($kitchenDurations),
            'completionAvgMin' => $avg($completionDurations),
            'lateCount' => $lateCount,
            'latePct' => $latePct,
            'validCompletedCount' => $validCompletedCount,
            'targets' => [
                'cashierMaxMinutes' => $cashierTarget,
                'kitchenMaxMinutes' => $kitchenTarget,
                'completionMaxMinutes' => $completionTarget,
            ],
        ];
    }

    private function computeOperationalSummary(CarbonImmutable $startUtc, CarbonImmutable $endUtc, bool $isSimulation): array
    {
        $driver = DB::connection()->getDriverName();
        $hourExpr = $driver === 'sqlite'
            ? "CAST(strftime('%H', datetime(orders.created_at, '+7 hours')) AS INTEGER)"
            : 'HOUR(DATE_ADD(orders.created_at, INTERVAL 7 HOUR))';

        $peak = $this->baseOrdersQuery($startUtc, $endUtc, $isSimulation)
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->selectRaw("{$hourExpr} as hr, COUNT(*) as cnt")
            ->groupByRaw($hourExpr)
            ->orderByDesc('cnt')
            ->first();

        $peakHour = null;
        if ($peak && (int) $peak->cnt > 0) {
            $h = (int) $peak->hr;
            $peakHour = [
                'range' => str_pad((string) $h, 2, '0', STR_PAD_LEFT).':00 - '.str_pad((string) (($h + 1) % 24), 2, '0', STR_PAD_LEFT).':00',
                'orderCount' => (int) $peak->cnt,
            ];
        }

        $cancelledQuery = Order::query()
            ->with('restaurantTable:id,number')
            ->where('is_simulation', $isSimulation)
            ->where(function ($q) {
                $q->where('IsDeleted', 0)->orWhereNull('IsDeleted');
            })
            ->where('created_at', '>=', $startUtc)
            ->where('created_at', '<', $endUtc)
            ->where('status', OrderStatus::Cancelled->value)
            ->orderByDesc('id');

        $cancelledCount = (clone $cancelledQuery)->count();
        $cancelledList = $cancelledQuery->limit(25)->get()->map(fn (Order $o) => [
            'id' => $o->public_id,
            'orderNumber' => $o->ticket_number ?: $o->public_id,
            'customerName' => $o->customer_name,
            'totalAmount' => (int) $o->total_amount,
            'cancelReason' => $o->cancel_reason ?: 'Tidak ada alasan tercatat',
            'createdAt' => $o->created_at?->toISOString(),
        ])->all();

        $unavailable = MenuItem::query()
            ->join('stocks', 'stocks.id', '=', 'menu_items.stock_id')
            ->whereNull('menu_items.deleted_at')
            ->where('stocks.available', false)
            ->selectRaw('menu_items.stock_id, MIN(menu_items.name) as name, MIN(menu_items.category_title) as category')
            ->groupBy('menu_items.stock_id')
            ->orderBy('name')
            ->get()
            ->map(fn ($row) => ['stockId' => $row->stock_id, 'name' => $row->name, 'category' => $row->category])
            ->all();

        $soldSub = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $q) {
                $q->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->selectRaw('order_items.name as item_name, SUM(order_items.quantity) as qty_sold')
            ->groupBy('order_items.name');

        $lowMenus = DB::table('menu_items')
            ->join('stocks', 'stocks.id', '=', 'menu_items.stock_id')
            ->leftJoinSub($soldSub, 'sold', fn ($join) => $join->on('sold.item_name', '=', 'menu_items.name'))
            ->whereNull('menu_items.deleted_at')
            ->where('stocks.available', true)
            ->selectRaw('menu_items.stock_id, MIN(menu_items.name) as name, COALESCE(MAX(sold.qty_sold), 0) as quantity_sold')
            ->groupBy('menu_items.stock_id')
            ->orderBy('quantity_sold')
            ->orderBy('name')
            ->limit(3)
            ->get()
            ->map(fn ($row) => ['stockId' => $row->stock_id, 'name' => $row->name, 'quantitySold' => (int) $row->quantity_sold])
            ->all();

        return [
            'peakHour' => $peakHour,
            'cancelledOrders' => ['count' => $cancelledCount, 'orders' => $cancelledList],
            'unavailableMenus' => ['count' => count($unavailable), 'items' => $unavailable],
            'lowPerformingMenus' => ['count' => count($lowMenus), 'items' => $lowMenus],
        ];
    }

    private function historyIndex(Request $request): JsonResponse
    {
        $todayJakarta = CarbonImmutable::now('Asia/Jakarta')->format('Y-m-d');

        $validated = $request->validate([
            'start' => ['sometimes', 'date_format:Y-m-d'],
            'end' => ['sometimes', 'date_format:Y-m-d'],
            'payment_method' => ['sometimes', Rule::in(['ALL', 'CASH', 'QRIS', 'EDC'])],
            'status' => ['sometimes', Rule::in(['ALL', ...array_column(OrderStatus::cases(), 'value')])],
            'search' => ['sometimes', 'nullable', 'string', 'max:80'],
            'sort' => ['sometimes', Rule::in(['newest', 'oldest'])],
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'export' => ['sometimes', 'boolean'],
            'mode' => ['sometimes', Rule::in(['production', 'simulation'])],
        ]);

        $start = $validated['start'] ?? $todayJakarta;
        $end = $validated['end'] ?? $todayJakarta;

        $startJakarta = CarbonImmutable::createFromFormat('!Y-m-d', $start, 'Asia/Jakarta');
        $endJakarta = CarbonImmutable::createFromFormat('!Y-m-d', $end, 'Asia/Jakarta');

        if ($startJakarta->greaterThan($endJakarta)) {
            throw ValidationException::withMessages(['start' => 'Tanggal mulai tidak boleh lebih besar dari tanggal selesai.']);
        }
        if ($startJakarta->diffInDays($endJakarta) > 732) {
            throw ValidationException::withMessages(['end' => 'Rentang tanggal laporan maksimal 732 hari (2 tahun).']);
        }

        $isLocal = app()->environment('local');
        $isSimulation = $isLocal && (($validated['mode'] ?? 'production') === 'simulation');

        $startUtc = $startJakarta->utc();
        $endUtc = $endJakarta->addDay()->utc();

        $paidBase = fn (): Builder => $this->baseOrdersQuery($startUtc, $endUtc, $isSimulation)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value);

        $summaryRow = $paidBase()
            ->selectRaw('COUNT(*) as paid_count, COALESCE(SUM(GREATEST(0, CAST(orders.total_amount AS SIGNED) - CAST(COALESCE(orders.refund_amount, 0) AS SIGNED))), 0) as total_revenue')
            ->first();

        $paidCount = (int) ($summaryRow->paid_count ?? 0);
        $totalRevenue = (int) ($summaryRow->total_revenue ?? 0);
        $averageOrderValue = $paidCount > 0 ? (int) round($totalRevenue / $paidCount) : 0;

        $totalItemsSold = (int) DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $q) {
                $q->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->sum('order_items.quantity');

        $driver = DB::connection()->getDriverName();
        $dateExpr = $driver === 'sqlite'
            ? "date(orders.created_at, '+7 hours')"
            : 'DATE(DATE_ADD(orders.created_at, INTERVAL 7 HOUR))';

        $dailyRows = $paidBase()
            ->selectRaw("{$dateExpr} as report_date, COALESCE(SUM(GREATEST(0, CAST(orders.total_amount AS SIGNED) - CAST(COALESCE(orders.refund_amount, 0) AS SIGNED))), 0) as revenue, COUNT(*) as tx_count")
            ->groupByRaw($dateExpr)
            ->orderBy('report_date')
            ->get()
            ->keyBy('report_date');

        $daily = [];
        for ($cursor = $startJakarta; $cursor->lessThanOrEqualTo($endJakarta); $cursor = $cursor->addDay()) {
            $key = $cursor->format('Y-m-d');
            $row = $dailyRows->get($key);
            $daily[] = ['date' => $key, 'revenue' => (int) ($row->revenue ?? 0), 'count' => (int) ($row->tx_count ?? 0)];
        }

        $methodRows = $paidBase()
            ->selectRaw('UPPER(orders.payment_method) as method, COUNT(*) as tx_count, COALESCE(SUM(orders.total_amount), 0) as total_amount')
            ->groupByRaw('UPPER(orders.payment_method)')
            ->get()
            ->keyBy('method');

        $paymentMethods = [];
        foreach (['QRIS', 'CASH', 'EDC'] as $method) {
            $row = $methodRows->get($method);
            $count = (int) ($row->tx_count ?? 0);
            $amount = (int) ($row->total_amount ?? 0);
            $paymentMethods[] = [
                'method' => $method,
                'count' => $count,
                'totalAmount' => $amount,
                'percentage' => $paidCount > 0 ? round(($count / $paidCount) * 100, 1) : 0.0,
            ];
        }

        $topMenus = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.is_simulation', $isSimulation)
            ->where(function (Builder $q) {
                $q->where('orders.IsDeleted', 0)->orWhereNull('orders.IsDeleted');
            })
            ->where('orders.created_at', '>=', $startUtc)
            ->where('orders.created_at', '<', $endUtc)
            ->whereRaw('UPPER(orders.payment_status) = ?', ['PAID'])
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->selectRaw('order_items.menu_item_id, order_items.name, COALESCE(SUM(order_items.quantity), 0) as total_qty, COALESCE(SUM(order_items.quantity * order_items.unit_price), 0) as total_revenue')
            ->groupBy('order_items.menu_item_id', 'order_items.name')
            ->orderByDesc('total_qty')
            ->orderByDesc('total_revenue')
            ->limit(5)
            ->get()
            ->values()
            ->map(fn ($row, $idx) => [
                'rank' => $idx + 1,
                'menuItemId' => (int) $row->menu_item_id,
                'name' => $row->name,
                'quantitySold' => (int) $row->total_qty,
                'totalRevenue' => (int) $row->total_revenue,
            ])
            ->all();

        $txQuery = Order::query()
            ->with(['restaurantTable:id,number'])
            ->withSum('items as total_items', 'quantity')
            ->where('is_simulation', $isSimulation)
            ->where(function ($q) {
                $q->where('IsDeleted', 0)->orWhereNull('IsDeleted');
            })
            ->where('created_at', '>=', $startUtc)
            ->where('created_at', '<', $endUtc);

        $paymentFilter = $validated['payment_method'] ?? 'ALL';
        if ($paymentFilter !== 'ALL') {
            $txQuery->whereRaw('UPPER(payment_method) = ?', [$paymentFilter]);
        }

        $statusFilter = $validated['status'] ?? 'ALL';
        if ($statusFilter !== 'ALL') {
            $txQuery->where('status', $statusFilter);
        }

        $search = trim((string) ($validated['search'] ?? ''));
        if ($search !== '') {
            $txQuery->where(function ($q) use ($search) {
                $q->where('public_id', 'like', '%'.$search.'%')
                    ->orWhere('ticket_number', 'like', '%'.$search.'%')
                    ->orWhere('customer_name', 'like', '%'.$search.'%');
            });
        }

        $sortDir = ($validated['sort'] ?? 'newest') === 'oldest' ? 'asc' : 'desc';
        $txQuery->orderBy('created_at', $sortDir)->orderBy('id', $sortDir);

        $isExport = (bool) ($validated['export'] ?? false);
        $perPage = (int) ($validated['per_page'] ?? 10);
        $page = (int) ($validated['page'] ?? 1);

        if ($isExport) {
            $items = $txQuery->limit(5000)->get();
            $pagination = ['currentPage' => 1, 'lastPage' => 1, 'perPage' => $items->count(), 'total' => $items->count()];
        } else {
            $paginator = $txQuery->paginate($perPage, ['*'], 'page', $page);
            $items = collect($paginator->items());
            $pagination = ['currentPage' => $paginator->currentPage(), 'lastPage' => $paginator->lastPage(), 'perPage' => $paginator->perPage(), 'total' => $paginator->total()];
        }

        $transactions = $items->map(fn (Order $order) => [
            'id' => $order->public_id,
            'orderNumber' => $order->ticket_number ?: $order->public_id,
            'publicId' => $order->public_id,
            'createdAt' => $order->created_at?->toISOString(),
            'source' => $order->source?->value ?? (string) $order->source,
            'tableNumber' => $order->restaurantTable?->number,
            'itemCount' => (int) ($order->total_items ?? 0),
            'paymentMethod' => strtoupper((string) $order->payment_method),
            'paymentStatus' => strtoupper((string) $order->payment_status),
            'totalAmount' => (int) $order->total_amount,
            'status' => $order->status?->value ?? (string) $order->status,
        ])->values()->all();

        return response()->json([
            'period' => ['start' => $start, 'end' => $end, 'timezone' => 'Asia/Jakarta'],
            'meta' => [
                'isLocal' => $isLocal,
                'mode' => $isSimulation ? 'simulation' : 'production',
                'simulationCount' => $isLocal ? Order::query()->where('is_simulation', true)->count() : 0,
                'productionCount' => Order::query()->where('is_simulation', false)->count(),
            ],
            'summary' => ['totalRevenue' => $totalRevenue, 'paidCount' => $paidCount, 'averageOrderValue' => $averageOrderValue, 'totalItemsSold' => $totalItemsSold],
            'daily' => $daily,
            'paymentMethods' => $paymentMethods,
            'topMenus' => $topMenus,
            'transactions' => $transactions,
            'pagination' => $pagination,
        ]);
    }
}
