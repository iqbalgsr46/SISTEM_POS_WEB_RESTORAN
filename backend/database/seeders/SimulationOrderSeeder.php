<?php

namespace Database\Seeders;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\RestaurantTable;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SimulationOrderSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local')) {
            throw new \RuntimeException('SimulationOrderSeeder hanya dapat dijalankan pada environment local/development.');
        }

        $menuByChannel = MenuItem::query()
            ->whereNull('deleted_at')
            ->get()
            ->groupBy('channel');

        if ($menuByChannel->isEmpty()) {
            $this->call(RestaurantSeeder::class);
            $menuByChannel = MenuItem::query()->whereNull('deleted_at')->get()->groupBy('channel');
        }

        $tables = RestaurantTable::query()->whereNull('deleted_at')->get()->values();
        $sources = OrderSource::cases();
        $customerNames = [
            'Budi Santoso', 'Siti Aminah', 'Andi Wijaya', 'Dewi Lestari',
            'Rizky Pratama', 'Putri Maharani', 'Dimas Saputra', 'Nadia Kusuma',
            'Fajar Nugroho', 'Ayu Wulandari', 'Rendra Hakim', 'Tania Putri',
            'Hendra Kusuma', 'Maya Sari', 'Bagas Prasetyo', 'Intan Permata',
        ];

        $cancelReasons = [
            'Pelanggan membatalkan pesanan',
            'Stok bahan utama habis',
            'Salah input menu oleh kasir',
            'Waktu tunggu terlalu lama',
        ];

        $nowJakarta = CarbonImmutable::now('Asia/Jakarta');
        $startMonth = $nowJakarta->subMonths(23)->startOfMonth();

        DB::table('table_occupancy_logs')->where('is_simulation', true)->delete();
        Order::query()->where('is_simulation', true)->delete();

        $ordersBatch = [];
        $itemsByPublicId = [];
        $sequence = 1;
        $hourPool = [9, 10, 11, 11, 12, 12, 12, 13, 13, 14, 15, 16, 17, 18, 18, 19, 19, 19, 20, 20, 21, 22];

        for ($m = 0; $m < 24; $m++) {
            $monthStart = $startMonth->addMonths($m);
            $daysInMonth = $monthStart->daysInMonth;
            $growthBase = 60 + ($m / 23) * 30;
            $seasonalWave = sin(($m / 12) * 2 * M_PI) * 6;
            $monthlyTarget = (int) round(($growthBase + $seasonalWave + random_int(-3, 3)) * 1_000_000);
            $baseDailyTarget = (int) round($monthlyTarget / $daysInMonth);

            for ($d = 0; $d < $daysInMonth; $d++) {
                $dayJakarta = $monthStart->addDays($d);
                if ($dayJakarta->greaterThan($nowJakarta->endOfDay())) {
                    break;
                }

                $isWeekend = $dayJakarta->isWeekend();
                $factor = $isWeekend ? random_int(110, 128) : random_int(82, 108);
                $dailyTarget = (int) round($baseDailyTarget * ($factor / 100));
                $paidRevenueToday = 0;
                $ordersToday = 0;

                while ($paidRevenueToday < $dailyTarget && $ordersToday < 28) {
                    $ordersToday++;
                    $source = $sources[array_rand($sources)];
                    $channelItems = $menuByChannel->get($source->channel()) ?? $menuByChannel->first();
                    if (! $channelItems || $channelItems->isEmpty()) {
                        continue;
                    }

                    $hour = $hourPool[array_rand($hourPool)];
                    $minute = random_int(0, 59);
                    $createdJakarta = $dayJakarta->setTime($hour, $minute, random_int(0, 59));
                    if ($createdJakarta->greaterThan($nowJakarta)) {
                        $createdJakarta = $nowJakarta->subMinutes(random_int(5, 180));
                    }
                    $createdUtc = $createdJakarta->utc()->format('Y-m-d H:i:s');

                    $pickCount = random_int(2, min(5, $channelItems->count()));
                    $picked = $channelItems->random($pickCount);
                    if ($picked instanceof MenuItem) {
                        $picked = collect([$picked]);
                    }

                    $subtotal = 0;
                    $lineItems = [];
                    foreach ($picked as $dish) {
                        $qty = random_int(1, 4);
                        $subtotal += $dish->price * $qty;
                        $lineItems[] = [
                            'menu_item_id' => $dish->id,
                            'name' => $dish->name,
                            'quantity' => $qty,
                            'unit_price' => $dish->price,
                            'station' => $dish->station,
                            'ready' => 1,
                            'selected_variants' => '[]',
                            'notes' => null,
                            'created_at' => $createdUtc,
                            'updated_at' => $createdUtc,
                            'CompanyCode' => 'ELON01',
                            'Status' => 1,
                            'IsDeleted' => 0,
                            'CreatedBy' => 'SIMULATION_SEED',
                            'CreatedDate' => $createdUtc,
                            'LastUpdatedBy' => 'SIMULATION_SEED',
                            'LastUpdatedDate' => $createdUtc,
                        ];
                    }

                    $serviceFee = $source === OrderSource::Cashier ? (int) config('restaurant.pos_service_fee', 0) : 0;
                    $taxAmount = $source === OrderSource::Kiosk ? (int) round($subtotal * ((float) config('restaurant.kiosk_tax_percent', 0)) / 100) : 0;
                    $totalAmount = $subtotal + $serviceFee + $taxAmount;

                    $isToday = $dayJakarta->isSameDay($nowJakarta);
                    $roll = random_int(1, 100);
                    if (! $isToday) {
                        if ($roll <= 93) {
                            $status = OrderStatus::Completed->value;
                            $paymentStatus = 'PAID';
                            $paidRevenueToday += $totalAmount;
                        } else {
                            $status = OrderStatus::Cancelled->value;
                            $paymentStatus = $roll % 2 === 0 ? 'PAID' : 'PENDING';
                        }
                    } elseif ($roll <= 55) {
                        $status = OrderStatus::Completed->value;
                        $paymentStatus = 'PAID';
                        $paidRevenueToday += $totalAmount;
                    } elseif ($roll <= 72) {
                        $status = OrderStatus::Ready->value;
                        $paymentStatus = 'PAID';
                        $paidRevenueToday += $totalAmount;
                    } elseif ($roll <= 85) {
                        $status = OrderStatus::Cooking->value;
                        $paymentStatus = 'PAID';
                        $paidRevenueToday += $totalAmount;
                    } elseif ($roll <= 94) {
                        $status = OrderStatus::Cooking->value;
                        $paymentStatus = 'PENDING';
                    } else {
                        $status = OrderStatus::Cancelled->value;
                        $paymentStatus = $roll % 2 === 0 ? 'PAID' : 'PENDING';
                    }

                    $table = ($source === OrderSource::DineIn && $tables->isNotEmpty()) ? $tables->random() : null;
                    $guestCount = $source === OrderSource::DineIn ? random_int(1, 5) : random_int(1, 2);
                    $refundAmount = 0;
                    $cancelReason = null;

                    if ($status === OrderStatus::Cancelled->value) {
                        $cancelReason = $cancelReasons[array_rand($cancelReasons)];
                        if ($paymentStatus === 'PAID') {
                            $refundAmount = $totalAmount;
                        }
                    }

                    $paymentMethod = random_int(1, 100) <= 58 ? 'QRIS' : 'CASH';

                    $acceptedJakarta = $createdJakarta->addSeconds(random_int(35, 115));
                    $cookingJakarta = $acceptedJakarta->addSeconds(random_int(15, 45));
                    $isLateRoll = random_int(1, 100) <= 16;
                    $kitchenSec = $isLateRoll ? random_int(620, 840) : random_int(330, 570);
                    $readyJakarta = in_array($status, [OrderStatus::Ready->value, OrderStatus::Completed->value], true)
                        ? $cookingJakarta->addSeconds($kitchenSec)
                        : null;
                    $completedJakarta = $status === OrderStatus::Completed->value && $readyJakarta
                        ? $readyJakarta->addSeconds($isLateRoll ? random_int(180, 320) : random_int(90, 210))
                        : null;

                    $publicId = 'SIM-'.Str::ulid();
                    $prefix = 'SIM-'.$source->ticketPrefix().($table ? '-'.$table->number : '');
                    $ticketNumber = $prefix.'-'.str_pad((string) $sequence, 6, '0', STR_PAD_LEFT);
                    $sequence++;

                    $ordersBatch[] = [
                        'public_id' => $publicId,
                        'ticket_number' => $ticketNumber,
                        'source' => $source->value,
                        'restaurant_table_id' => $table?->id,
                        'customer_name' => $customerNames[array_rand($customerNames)],
                        'customer_phone' => null,
                        'guest_count' => $guestCount,
                        'notes' => 'Data simulasi 2 tahun',
                        'cancel_reason' => $cancelReason,
                        'status' => $status,
                        'payment_method' => $paymentMethod,
                        'payment_status' => $paymentStatus,
                        'subtotal' => $subtotal,
                        'service_fee' => $serviceFee,
                        'tax_amount' => $taxAmount,
                        'total_amount' => $totalAmount,
                        'refund_amount' => $refundAmount,
                        'is_simulation' => 1,
                        'created_at' => $createdUtc,
                        'accepted_at' => $status !== OrderStatus::Cancelled->value ? $acceptedJakarta->utc()->format('Y-m-d H:i:s') : null,
                        'cooking_at' => $status !== OrderStatus::Cancelled->value ? $cookingJakarta->utc()->format('Y-m-d H:i:s') : null,
                        'ready_at' => $readyJakarta?->utc()->format('Y-m-d H:i:s'),
                        'completed_at' => $completedJakarta?->utc()->format('Y-m-d H:i:s'),
                        'updated_at' => ($completedJakarta ?? $readyJakarta ?? $createdJakarta)->utc()->format('Y-m-d H:i:s'),
                        'CompanyCode' => 'ELON01',
                        'IsDeleted' => 0,
                        'CreatedBy' => 'SIMULATION_SEED',
                        'CreatedDate' => $createdUtc,
                        'LastUpdatedBy' => 'SIMULATION_SEED',
                        'LastUpdatedDate' => $createdUtc,
                    ];

                    $itemsByPublicId[$publicId] = $lineItems;
                }
            }
        }

        DB::transaction(function () use ($ordersBatch, $itemsByPublicId) {
            foreach (array_chunk($ordersBatch, 500) as $chunk) {
                DB::table('orders')->insert($chunk);
            }

            $idMap = DB::table('orders')
                ->where('is_simulation', 1)
                ->pluck('id', 'public_id');

            $allItems = [];
            foreach ($itemsByPublicId as $publicId => $lines) {
                $orderId = $idMap->get($publicId);
                if (! $orderId) {
                    continue;
                }
                foreach ($lines as $line) {
                    $line['order_id'] = $orderId;
                    $allItems[] = $line;
                }
            }

            foreach (array_chunk($allItems, 1000) as $chunk) {
                DB::table('order_items')->insert($chunk);
            }

            $simDineOrders = DB::table('orders')
                ->where('is_simulation', 1)
                ->whereNotNull('restaurant_table_id')
                ->where('status', '!=', OrderStatus::Cancelled->value)
                ->get(['id', 'restaurant_table_id', 'guest_count', 'created_at', 'completed_at']);

            $occLogs = [];
            foreach ($simDineOrders as $o) {
                $durMin = random_int(25, 55);
                $started = CarbonImmutable::parse($o->created_at, 'UTC');
                $ended = $o->completed_at
                    ? CarbonImmutable::parse($o->completed_at, 'UTC')->addMinutes(random_int(12, 30))
                    : $started->addMinutes($durMin);
                $actualDur = max(1, (int) round($started->diffInSeconds($ended) / 60));
                $occLogs[] = [
                    'restaurant_table_id' => $o->restaurant_table_id,
                    'order_id' => $o->id,
                    'occupancy_status' => 'occupied',
                    'guest_count' => $o->guest_count,
                    'started_at' => $started->format('Y-m-d H:i:s'),
                    'ended_at' => $ended->format('Y-m-d H:i:s'),
                    'duration_minutes' => $actualDur,
                    'is_simulation' => 1,
                    'created_at' => $started->format('Y-m-d H:i:s'),
                    'updated_at' => $ended->format('Y-m-d H:i:s'),
                    'CompanyCode' => 'ELON01',
                    'Status' => 1,
                    'IsDeleted' => 0,
                    'CreatedBy' => 'SIMULATION_SEED',
                    'CreatedDate' => $started->format('Y-m-d H:i:s'),
                ];
            }
            foreach (array_chunk($occLogs, 1000) as $chunk) {
                DB::table('table_occupancy_logs')->insert($chunk);
            }
        });
    }
}
