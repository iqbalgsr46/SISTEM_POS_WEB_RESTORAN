<?php

namespace App\Services;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\Order;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DashboardSimulationService
{
    private const CATEGORY_MAP = [
        'makanan' => ['mie', 'makanan'],
        'minuman' => ['minuman', 'beverages'],
        'cemilan' => ['camilan', 'snack', 'cemilan'],
        'combat' => ['combat', 'kombo'],
    ];

    private const CUSTOMER_NAMES = [
        'Rina Kartika', 'Budi Santoso', 'Siti Rahma', 'Andi Pratama',
        'Dewi Lestari', 'Fajar Nugroho', 'Nadia Putri', 'Rizky Ramadhan',
        'Ayu Wulandari', 'Dimas Saputra',
    ];

    private const CANCEL_REASONS = [
        ['reason' => 'Berubah pikiran', 'actor' => 'CUSTOMER'],
        ['reason' => 'Salah memilih menu', 'actor' => 'CUSTOMER'],
        ['reason' => 'Menu tidak tersedia', 'actor' => 'CASHIER'],
        ['reason' => 'Pesanan ganda', 'actor' => 'CUSTOMER'],
    ];

    public function buildPayload(string $categoryFilter = 'ALL'): array
    {
        $nowJkt = CarbonImmutable::now('Asia/Jakarta');
        $todayStr = $nowJkt->format('Y-m-d');

        $this->ensureTodayAndTick($nowJkt, $todayStr);

        $orders = DB::table('dashboard_sim_orders')
            ->where('sim_date', $todayStr)
            ->orderBy('id')
            ->get();

        $paidActive = $orders->filter(fn ($o) => strtoupper((string) $o->payment_status) === 'PAID' && $o->status !== OrderStatus::Cancelled->value);
        $revenue = (int) $paidActive->sum('total_amount');
        $ordersCount = $paidActive->count();
        $customers = (int) $paidActive->sum('guest_count');

        // Tables summary (simulated live occupancy from active sim orders + physical table count)
        $totalActiveTables = max(1, (int) DB::table('restaurant_tables')->whereNull('deleted_at')->count());
        $activeSimDineIn = $orders->filter(
            fn ($o) => $o->source === OrderSource::DineIn->value && ! in_array($o->status, [OrderStatus::Completed->value, OrderStatus::Cancelled->value], true)
        );
        $occupiedTableNumbers = $activeSimDineIn
            ->pluck('table_number')
            ->filter(fn ($num) => $num !== null && $num !== '')
            ->map(fn ($num) => (string) $num)
            ->unique()
            ->values()
            ->all();
        $occupiedTables = min($totalActiveTables, max(count($occupiedTableNumbers), $activeSimDineIn->count()));
        $availableTables = max(0, $totalActiveTables - $occupiedTables);

        // Live Orders
        $formatLive = fn ($o) => [
            'id' => $o->public_id,
            'orderNumber' => $o->ticket_number ?: $o->public_id,
            'source' => $o->source === OrderSource::DineIn->value ? 'Dine In' : 'Takeaway',
            'tableNumber' => $o->table_number,
            'customerName' => $o->customer_name ?: 'Pelanggan',
            'itemCount' => (int) $o->item_count,
            'totalAmount' => (int) $o->total_amount,
            'status' => $o->status,
            'createdAt' => $o->created_at ? CarbonImmutable::parse($o->created_at, 'UTC')->toISOString() : null,
        ];

        $cookingOrders = $orders->where('status', OrderStatus::Cooking->value)->sortByDesc('id')->values();
        $readyOrders = $orders->where('status', OrderStatus::Ready->value)->sortByDesc('id')->values();
        $completedOrders = $orders->where('status', OrderStatus::Completed->value)->sortByDesc('id')->values();

        $liveOrders = [
            'incoming' => ['count' => 0, 'orders' => []],
            'accepted' => ['count' => 0, 'orders' => []],
            'kitchen' => ['count' => $cookingOrders->count(), 'orders' => $cookingOrders->take(8)->map($formatLive)->all()],
            'ready' => ['count' => $readyOrders->count(), 'orders' => $readyOrders->take(8)->map($formatLive)->all()],
            'completedToday' => ['count' => $completedOrders->count(), 'orders' => $completedOrders->take(8)->map($formatLive)->all()],
        ];

        // Hourly Sales Chart (09:00 .. max(09, currentHour))
        $opHours = config('restaurant.operating_hours', ['start' => 9, 'end' => 23]);
        $startHr = (int) ($opHours['start'] ?? 9);
        $endHr = min((int) ($opHours['end'] ?? 23), max($startHr, $nowJkt->hour));

        $byHour = [];
        for ($h = $startHr; $h <= $endHr; $h++) {
            $byHour[$h] = ['revenue' => 0, 'orders' => 0, 'items' => 0];
        }
        foreach ($paidActive as $o) {
            if (! $o->created_at) continue;
            $hr = CarbonImmutable::parse($o->created_at, 'UTC')->setTimezone('Asia/Jakarta')->hour;
            if (isset($byHour[$hr])) {
                $byHour[$hr]['revenue'] += (int) $o->total_amount;
                $byHour[$hr]['orders'] += 1;
                $byHour[$hr]['items'] += (int) $o->item_count;
            }
        }
        $points = [];
        foreach ($byHour as $h => $agg) {
            $points[] = [
                'key' => (string) $h,
                'label' => str_pad((string) $h, 2, '0', STR_PAD_LEFT).':00',
                'revenue' => $agg['revenue'],
                'compareRevenue' => null,
                'orders' => $agg['orders'],
                'items' => $agg['items'],
            ];
        }

        // Dine In vs Takeaway
        $dineOrders = $paidActive->where('source', OrderSource::DineIn->value);
        $takeOrders = $paidActive->where('source', '!=', OrderSource::DineIn->value);
        $dineCnt = $dineOrders->count();
        $takeCnt = $takeOrders->count();
        $totOrderTypes = $dineCnt + $takeCnt;

        $dineInVsTakeaway = [
            'totalOrders' => $totOrderTypes,
            'dineIn' => [
                'count' => $dineCnt,
                'percentage' => $totOrderTypes > 0 ? round(($dineCnt / $totOrderTypes) * 100, 1) : 0.0,
                'revenue' => (int) $dineOrders->sum('total_amount'),
                'customers' => (int) $dineOrders->sum('guest_count'),
                'hasGuestData' => $dineCnt > 0,
            ],
            'takeaway' => [
                'count' => $takeCnt,
                'percentage' => $totOrderTypes > 0 ? round(($takeCnt / $totOrderTypes) * 100, 1) : 0.0,
                'revenue' => (int) $takeOrders->sum('total_amount'),
                'customers' => (int) $takeOrders->sum('guest_count'),
                'hasGuestData' => $takeCnt > 0,
            ],
        ];

        // Payment Methods (CASH & QRIS)
        $cashOrders = $paidActive->filter(fn ($o) => strtoupper((string) $o->payment_method) === 'CASH');
        $qrisOrders = $paidActive->filter(fn ($o) => strtoupper((string) $o->payment_method) === 'QRIS');
        $cashAmt = (int) $cashOrders->sum('total_amount');
        $qrisAmt = (int) $qrisOrders->sum('total_amount');
        $totPayAmt = $cashAmt + $qrisAmt;
        $totPayCnt = $cashOrders->count() + $qrisOrders->count();

        $paymentMethods = [
            'totalAmount' => $totPayAmt,
            'totalCount' => $totPayCnt,
            'items' => [
                [
                    'method' => 'CASH',
                    'amount' => $cashAmt,
                    'count' => $cashOrders->count(),
                    'amountPct' => $totPayAmt > 0 ? round(($cashAmt / $totPayAmt) * 100, 1) : 0.0,
                    'countPct' => $totPayCnt > 0 ? round(($cashOrders->count() / $totPayCnt) * 100, 1) : 0.0,
                ],
                [
                    'method' => 'QRIS',
                    'amount' => $qrisAmt,
                    'count' => $qrisOrders->count(),
                    'amountPct' => $totPayAmt > 0 ? round(($qrisAmt / $totPayAmt) * 100, 1) : 0.0,
                    'countPct' => $totPayCnt > 0 ? round(($qrisOrders->count() / $totPayCnt) * 100, 1) : 0.0,
                ],
            ],
        ];

        // Sales Target (reuses report_settings.daily_sales_target)
        $targetRow = DB::table('report_settings')->where('key', 'daily_sales_target')->first();
        $dailyTarget = ($targetRow && is_numeric($targetRow->value) && (int) $targetRow->value > 0) ? (int) $targetRow->value : null;
        $salesTarget = $dailyTarget
            ? [
                'configured' => true,
                'dailyTarget' => $dailyTarget,
                'periodTarget' => $dailyTarget,
                'realization' => $revenue,
                'percentage' => round(($revenue / $dailyTarget) * 100, 1),
                'difference' => $revenue - $dailyTarget,
            ]
            : ['configured' => false, 'dailyTarget' => null, 'periodTarget' => null, 'realization' => $revenue, 'percentage' => 0.0, 'difference' => 0];

        // Top Menus from dashboard_sim_order_items (single aggregated query)
        $categories = [
            ['id' => 'makanan', 'label' => 'Makanan'],
            ['id' => 'minuman', 'label' => 'Minuman'],
            ['id' => 'cemilan', 'label' => 'Cemilan'],
            ['id' => 'combat', 'label' => 'Combat'],
        ];
        $allItemRows = DB::table('dashboard_sim_order_items as di')
            ->join('dashboard_sim_orders as do', 'do.id', '=', 'di.dashboard_sim_order_id')
            ->leftJoin('menu_items as mi', 'mi.id', '=', 'di.menu_item_id')
            ->where('do.sim_date', $todayStr)
            ->whereRaw('UPPER(do.payment_status) = ?', ['PAID'])
            ->where('do.status', '!=', OrderStatus::Cancelled->value)
            ->selectRaw('di.name, di.category_id, COALESCE(SUM(di.quantity), 0) as total_qty, COALESCE(SUM(di.quantity * di.unit_price), 0) as total_revenue, MAX(mi.details) as details_json')
            ->groupBy('di.name', 'di.category_id')
            ->get();

        $buildTop = function (?array $allowedCategories) use ($allItemRows) {
            $grouped = [];
            foreach ($allItemRows as $row) {
                if ($allowedCategories !== null && ! in_array($row->category_id, $allowedCategories, true)) {
                    continue;
                }
                if (! isset($grouped[$row->name])) {
                    $grouped[$row->name] = [
                        'name' => $row->name,
                        'total_qty' => 0,
                        'total_revenue' => 0,
                        'details_json' => $row->details_json,
                    ];
                }
                $grouped[$row->name]['total_qty'] += (int) $row->total_qty;
                $grouped[$row->name]['total_revenue'] += (int) $row->total_revenue;
            }
            usort($grouped, static fn ($a, $b) => ($b['total_qty'] <=> $a['total_qty']) ?: ($b['total_revenue'] <=> $a['total_revenue']));
            $topRows = array_slice($grouped, 0, 5);
            $maxQty = max(1, (int) ($topRows[0]['total_qty'] ?? 1));

            return array_map(static function ($row, $idx) use ($maxQty) {
                $details = $row['details_json'] ? json_decode($row['details_json'], true) : [];
                return [
                    'rank' => $idx + 1,
                    'name' => $row['name'],
                    'image' => $details['image'] ?? null,
                    'quantitySold' => (int) $row['total_qty'],
                    'totalRevenue' => (int) $row['total_revenue'],
                    'barPct' => (int) round(((int) $row['total_qty'] / $maxQty) * 100),
                ];
            }, $topRows, array_keys($topRows));
        };

        $itemsByCategory = ['ALL' => $buildTop(null)];
        foreach ($categories as $c) {
            $allowed = self::CATEGORY_MAP[strtolower($c['id'])] ?? [$c['id']];
            $itemsByCategory[$c['id']] = $buildTop($allowed);
        }
        $topMenus = [
            'categories' => $categories,
            'items' => $itemsByCategory[$categoryFilter] ?? $itemsByCategory['ALL'],
            'itemsByCategory' => $itemsByCategory,
        ];

        // Operational Summary
        $cancelledSim = $orders->where('status', OrderStatus::Cancelled->value)->values();
        $peakHrEntry = collect($points)->sortByDesc('orders')->first();
        $peakHour = null;
        if ($peakHrEntry && $peakHrEntry['orders'] > 0) {
            $h = (int) $peakHrEntry['key'];
            $peakHour = [
                'range' => str_pad((string) $h, 2, '0', STR_PAD_LEFT).':00 - '.str_pad((string) (($h + 1) % 24), 2, '0', STR_PAD_LEFT).':00',
                'orderCount' => (int) $peakHrEntry['orders'],
                'hour' => $peakHrEntry['label'],
                'orders' => (int) $peakHrEntry['orders'],
                'revenue' => (int) $peakHrEntry['revenue'],
            ];
        }

        $operational = [
            'peakHour' => $peakHour,
            'cancelledOrders' => [
                'count' => $cancelledSim->count(),
                'orders' => $cancelledSim->take(8)->map($formatLive)->all(),
            ],
            'unavailableMenus' => ['count' => 0, 'items' => []],
            'lowPerformingMenus' => ['count' => 0, 'items' => []],
        ];

        // Service Performance
        $settings = DB::table('report_settings')
            ->whereIn('key', ['service_target_cashier_min', 'service_target_kitchen_min', 'service_target_completion_min'])
            ->pluck('value', 'key');
        $cashierTarget = max(1, (int) ($settings->get('service_target_cashier_min') ?? 2));
        $kitchenTarget = max(1, (int) ($settings->get('service_target_kitchen_min') ?? 10));
        $completionTarget = max(1, (int) ($settings->get('service_target_completion_min') ?? 15));

        $cDurations = [];
        $kDurations = [];
        $compDurations = [];
        foreach ($orders as $row) {
            if ($row->status === OrderStatus::Cancelled->value) continue;
            $cMs = $row->created_at ? strtotime((string) $row->created_at) : false;
            $aMs = $row->accepted_at ? strtotime((string) $row->accepted_at) : false;
            $ckMs = $row->cooking_at ? strtotime((string) $row->cooking_at) : false;
            $rMs = $row->ready_at ? strtotime((string) $row->ready_at) : false;
            $cmpMs = $row->completed_at ? strtotime((string) $row->completed_at) : false;

            if ($cMs && $aMs && $aMs >= $cMs) $cDurations[] = ($aMs - $cMs) / 60;
            if ($ckMs && $rMs && $rMs >= $ckMs) $kDurations[] = ($rMs - $ckMs) / 60;
            if ($row->status === OrderStatus::Completed->value && $cMs && $cmpMs && $cmpMs >= $cMs) {
                $compDurations[] = ($cmpMs - $cMs) / 60;
            }
        }
        $avg = static fn (array $arr): ?float => count($arr) > 0 ? round(array_sum($arr) / count($arr), 1) : null;
        $validComp = count($compDurations);
        $lateCount = $validComp > 0 ? count(array_filter($compDurations, static fn ($m) => $m > $completionTarget)) : null;
        $latePct = ($validComp > 0 && $lateCount !== null) ? round(($lateCount / $validComp) * 100, 1) : null;

        return [
            'period' => [
                'type' => 'today',
                'offset' => 0,
                'canGoForward' => false,
                'isInProgress' => true,
                'start' => $todayStr,
                'end' => $todayStr,
                'compareMode' => 'none',
                'compareStart' => null,
                'compareEnd' => null,
                'timezone' => 'Asia/Jakarta',
            ],
            'meta' => [
                'isLocal' => true,
                'mode' => 'simulation',
                'simulationCount' => $orders->count(),
                'productionCount' => Order::query()->where('is_simulation', false)->count(),
                'operatingHours' => $opHours,
            ],
            'summary' => [
                'revenue' => $revenue,
                'revenuePrev' => 0,
                'revenueDeltaPct' => null,
                'ordersCount' => $ordersCount,
                'ordersPrev' => 0,
                'ordersDeltaPct' => null,
                'tables' => [
                    'totalActive' => $totalActiveTables,
                    'available' => $availableTables,
                    'occupied' => $occupiedTables,
                    'occupancyPct' => $totalActiveTables > 0 ? (int) round(($occupiedTables / $totalActiveTables) * 100) : 0,
                    'occupiedTableNumbers' => $occupiedTableNumbers,
                ],
                'customers' => $customers,
                'customersPrev' => 0,
                'customersDeltaPct' => null,
                'recordedGuestOrders' => $ordersCount,
            ],
            'liveOrders' => $liveOrders,
            'salesChart' => [
                'granularity' => 'hourly',
                'offHours' => null,
                'points' => $points,
            ],
            'dineInVsTakeaway' => $dineInVsTakeaway,
            'paymentMethods' => $paymentMethods,
            'salesTarget' => $salesTarget,
            'topMenus' => $topMenus,
            'operational' => $operational,
            'servicePerformance' => [
                'cashierAvgMin' => $avg($cDurations),
                'kitchenAvgMin' => $avg($kDurations),
                'completionAvgMin' => $avg($compDurations),
                'lateCount' => $lateCount,
                'latePct' => $latePct,
                'validCompletedCount' => $validComp,
                'targets' => [
                    'cashierMaxMinutes' => $cashierTarget,
                    'kitchenMaxMinutes' => $kitchenTarget,
                    'completionMaxMinutes' => $completionTarget,
                ],
            ],
        ];
    }

    private function ensureTodayAndTick(CarbonImmutable $nowJkt, string $todayStr): void
    {
        $count = DB::table('dashboard_sim_orders')->where('sim_date', $todayStr)->count();

        if ($count === 0) {
            // Keep only today's dashboard simulation rows on day rollover
            DB::table('dashboard_sim_orders')->where('sim_date', '!=', $todayStr)->delete();

            $menus = DB::table('menu_items')->whereNull('deleted_at')->get(['id', 'name', 'category_id', 'price', 'station']);
            if ($menus->isEmpty()) {
                return;
            }
            $tables = DB::table('restaurant_tables')->whereNull('deleted_at')->pluck('number')->all();

            // Seed initial today's dataset from 09:00 up to current hour
            $startHr = 9;
            $curHr = max($startHr, $nowJkt->hour);
            for ($h = $startHr; $h <= $curHr; $h++) {
                $ordersInHour = $h === $curHr ? 3 : random_int(2, 4);
                for ($i = 0; $i < $ordersInHour; $i++) {
                    $min = $h === $curHr ? random_int(0, max(1, $nowJkt->minute)) : random_int(0, 58);
                    $createdJkt = $nowJkt->setTime($h, $min, random_int(0, 50));
                    $status = OrderStatus::Completed->value;
                    if ($h === $curHr && $i === $ordersInHour - 1) {
                        $status = OrderStatus::Cooking->value;
                    } elseif ($h === $curHr && $i === $ordersInHour - 2) {
                        $status = OrderStatus::Ready->value;
                    } elseif ($h === $startHr + 1 && $i === 0) {
                        $status = OrderStatus::Cancelled->value;
                    }
                    $this->insertSimOrder($todayStr, $createdJkt, $status, $menus, $tables);
                }
            }
            return;
        }

        // Dynamic live tick every >= 20 seconds (capped at 160 orders/day)
        $latest = DB::table('dashboard_sim_orders')->where('sim_date', $todayStr)->orderByDesc('id')->first();
        $lastTs = $latest && $latest->updated_at ? strtotime((string) $latest->updated_at) : 0;
        if (time() - $lastTs >= 20 && $count < 160) {
            $menus = DB::table('menu_items')->whereNull('deleted_at')->get(['id', 'name', 'category_id', 'price', 'station']);
            if ($menus->isEmpty()) {
                return;
            }
            $tables = DB::table('restaurant_tables')->whereNull('deleted_at')->pluck('number')->all();
            // Advance 1 COOKING -> READY or READY -> COMPLETED
            $cooking = DB::table('dashboard_sim_orders')
                ->where('sim_date', $todayStr)
                ->where('status', OrderStatus::Cooking->value)
                ->orderBy('id')
                ->first();
            if ($cooking) {
                DB::table('dashboard_sim_orders')->where('id', $cooking->id)->update([
                    'status' => OrderStatus::Ready->value,
                    'ready_at' => $nowJkt->utc()->format('Y-m-d H:i:s'),
                    'updated_at' => $nowJkt->utc()->format('Y-m-d H:i:s'),
                ]);
            }

            $ready = DB::table('dashboard_sim_orders')
                ->where('sim_date', $todayStr)
                ->where('status', OrderStatus::Ready->value)
                ->orderBy('id')
                ->first();
            if ($ready) {
                DB::table('dashboard_sim_orders')->where('id', $ready->id)->update([
                    'status' => OrderStatus::Completed->value,
                    'completed_at' => $nowJkt->utc()->format('Y-m-d H:i:s'),
                    'updated_at' => $nowJkt->utc()->format('Y-m-d H:i:s'),
                ]);
            }

            // Insert 1 fresh order at current WIB time (either COMPLETED or COOKING)
            $newStatus = random_int(1, 10) <= 7 ? OrderStatus::Completed->value : OrderStatus::Cooking->value;
            $this->insertSimOrder($todayStr, $nowJkt, $newStatus, $menus, $tables);
        }
    }

    private function insertSimOrder(
        string $todayStr,
        CarbonImmutable $createdJkt,
        string $status,
        $menus,
        array $tables
    ): void {
        $isDineIn = random_int(1, 100) <= 68;
        $source = $isDineIn ? OrderSource::DineIn->value : OrderSource::Takeaway->value;
        $tableNum = ($isDineIn && ! empty($tables)) ? (string) $tables[array_rand($tables)] : null;
        $guestCount = $isDineIn ? random_int(1, 4) : random_int(1, 2);
        $payMethod = random_int(1, 100) <= 60 ? 'QRIS' : 'CASH';

        $itemCountChoice = random_int(1, 3);
        $picked = $menus->random(min($itemCountChoice, $menus->count()));
        $totalAmount = 0;
        $totalQty = 0;
        $itemRows = [];
        foreach ($picked as $m) {
            $qty = random_int(1, 2);
            $totalAmount += (int) $m->price * $qty;
            $totalQty += $qty;
            $itemRows[] = [
                'menu_item_id' => $m->id,
                'name' => $m->name,
                'category_id' => $m->category_id,
                'quantity' => $qty,
                'unit_price' => (int) $m->price,
                'station' => $m->station ?: 'kitchen',
            ];
        }

        $cancelReason = null;
        $cancelledBy = null;
        if ($status === OrderStatus::Cancelled->value) {
            $pick = self::CANCEL_REASONS[array_rand(self::CANCEL_REASONS)];
            $cancelReason = $pick['reason'];
            $cancelledBy = $pick['actor'];
        }

        $acceptedJkt = $status !== OrderStatus::Cancelled->value ? $createdJkt->addSeconds(random_int(30, 90)) : null;
        $cookingJkt = $acceptedJkt ? $acceptedJkt->addSeconds(random_int(10, 30)) : null;
        $readyJkt = ($cookingJkt && in_array($status, [OrderStatus::Ready->value, OrderStatus::Completed->value], true))
            ? $cookingJkt->addSeconds(random_int(240, 540))
            : null;
        $completedJkt = ($readyJkt && $status === OrderStatus::Completed->value)
            ? $readyJkt->addSeconds(random_int(60, 180))
            : null;

        $pubId = 'DSIM-'.Str::ulid();
        $orderId = DB::table('dashboard_sim_orders')->insertGetId([
            'sim_date' => $todayStr,
            'public_id' => $pubId,
            'ticket_number' => 'DSIM-'.($isDineIn ? 'DI-' : 'TA-').random_int(1000, 9999),
            'source' => $source,
            'table_number' => $tableNum,
            'customer_name' => self::CUSTOMER_NAMES[array_rand(self::CUSTOMER_NAMES)],
            'guest_count' => $guestCount,
            'status' => $status,
            'payment_method' => $payMethod,
            'payment_status' => $status === OrderStatus::Cancelled->value ? 'PENDING' : 'PAID',
            'total_amount' => $totalAmount,
            'item_count' => $totalQty,
            'cancel_reason' => $cancelReason,
            'cancelled_by' => $cancelledBy,
            'cashier_name' => 'Kasir Simulasi',
            'accepted_at' => $acceptedJkt?->utc()->format('Y-m-d H:i:s'),
            'cooking_at' => $cookingJkt?->utc()->format('Y-m-d H:i:s'),
            'ready_at' => $readyJkt?->utc()->format('Y-m-d H:i:s'),
            'completed_at' => $completedJkt?->utc()->format('Y-m-d H:i:s'),
            'created_at' => $createdJkt->utc()->format('Y-m-d H:i:s'),
            'updated_at' => now(),
        ]);

        $nowStr = now()->format('Y-m-d H:i:s');
        foreach ($itemRows as &$ir) {
            $ir['dashboard_sim_order_id'] = $orderId;
            $ir['created_at'] = $nowStr;
            $ir['updated_at'] = $nowStr;
        }
        unset($ir);
        DB::table('dashboard_sim_order_items')->insert($itemRows);
    }
}
