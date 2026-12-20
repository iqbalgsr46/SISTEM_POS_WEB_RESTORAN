<?php

namespace App\Services;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\RestaurantTable;
use App\Models\Stock;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderService
{
    public function create(array $data, ?User $customer = null): Order
    {
        return DB::transaction(function () use ($data, $customer) {
            $source = OrderSource::from($data['source']);
            $table = empty($data['tableNumber']) ? null : RestaurantTable::query()
                ->where('number', $data['tableNumber'])->lockForUpdate()->firstOrFail();

            if ($table?->status === 'cleaning') {
                throw ValidationException::withMessages(['tableNumber' => 'Meja masih dibersihkan.']);
            }

            $items = $this->priceItems($source, $data['items']);
            $subtotal = array_sum(array_map(fn ($item) => $item['unit_price'] * $item['quantity'], $items));
            $serviceFee = 0;
            $tax = (int) round($subtotal * config('restaurant.tax_percent', 10) / 100);
            $paymentMethod = strtoupper((string) $data['paymentMethod']);
            // QRIS settles automatically without cashier confirmation; customer Cash stays PENDING until cashier confirms.
            $paymentStatus = ($paymentMethod === 'QRIS' || $source === OrderSource::Cashier) ? 'PAID' : 'PENDING';

            $order = Order::create([
                'public_id' => 'ORD-'.Str::ulid(),
                'source' => $source,
                'restaurant_table_id' => $table?->id,
                'user_id' => $customer?->id,
                'customer_name' => $data['customerName'] ?? ($customer?->name ?? ($table ? 'Tamu Meja '.$table->number : 'Pelanggan')),
                'customer_phone' => $data['customerPhone'] ?? ($customer?->phone ?: null),
                'notes' => $data['notes'] ?? null,
                'status' => OrderStatus::Cooking,
                'accepted_at' => now(),
                'cooking_at' => now(),
                'payment_method' => $paymentMethod,
                'payment_status' => $paymentStatus,
                'subtotal' => $subtotal,
                'service_fee' => $serviceFee,
                'tax_amount' => $tax,
                'total_amount' => $subtotal + $serviceFee + $tax,
            ]);

            // The database sequence stays unique across requests, workers, and restarts.
            $prefix = $source->ticketPrefix().($source === OrderSource::DineIn ? '-'.$table->number : '');
            $order->update(['ticket_number' => $prefix.'-'.str_pad((string) $order->id, 4, '0', STR_PAD_LEFT)]);
            $order->items()->createMany($items);

            if ($table) {
                $wasOccupied = $table->status === 'occupied';
                $table->update([
                    'status' => 'occupied',
                    'active_ticket' => $order->ticket_number,
                    'occupied_at' => $table->occupied_at ?? now(),
                ]);
                if (! $wasOccupied) {
                    DB::table('table_occupancy_logs')->insert([
                        'restaurant_table_id' => $table->id,
                        'order_id' => $order->id,
                        'occupancy_status' => 'occupied',
                        'guest_count' => $order->guest_count,
                        'started_at' => now(),
                        'is_simulation' => (bool) $order->is_simulation,
                        'created_at' => now(),
                        'updated_at' => now(),
                        'CompanyCode' => 'ELON01',
                        'Status' => 1,
                        'IsDeleted' => 0,
                        'CreatedBy' => $order->CreatedBy ?? 'SYSTEM',
                        'CreatedDate' => now(),
                    ]);
                }
            }

            return $order->load(['items', 'restaurantTable']);
        }, attempts: 3);
    }

    private function priceItems(OrderSource $source, array $items): array
    {
        $menu = MenuItem::query()->where('channel', $source->channel())
            ->whereIn('code', array_column($items, 'menu_item_id'))->orderBy('id')->lockForUpdate()->get()->keyBy('code');
        $stocks = Stock::query()->whereIn('id', $menu->pluck('stock_id'))
            ->orderBy('id')->lockForUpdate()->get()->keyBy('id');

        return array_map(function ($item) use ($menu, $stocks) {
            $dish = $menu->get($item['menu_item_id']);
            if (! $dish || ! $stocks->get($dish->stock_id)?->available) {
                throw ValidationException::withMessages(['items' => 'Menu tidak ditemukan atau sedang habis: '.$item['menu_item_id']]);
            }

            return [
                'menu_item_id' => $dish->id,
                'name' => $dish->name,
                'quantity' => $item['quantity'],
                'unit_price' => $dish->price,
                'station' => $dish->station,
                'selected_variants' => $item['selected_variants'],
                'notes' => $item['notes'] ?? null,
            ];
        }, $items);
    }

    public function update(array $data): Order
    {
        return DB::transaction(function () use ($data) {
            $order = Order::query()->withIdentifier($data['id'])->lockForUpdate()->firstOrFail();
            $nextStatus = isset($data['status']) ? OrderStatus::from($data['status']) : $order->status;

            if (! $order->status->canTransitionTo($nextStatus)) {
                throw ValidationException::withMessages(['status' => 'Perubahan status pesanan tidak diizinkan.']);
            }

            if (isset($data['items'])) {
                if ($order->status->isTerminal()) {
                    throw ValidationException::withMessages(['items' => 'Pesanan sudah ditutup.']);
                }

                foreach ($data['items'] as $item) {
                    $line = $order->items()->find($item['id']);
                    if (! $line) {
                        throw ValidationException::withMessages(['items' => 'Item bukan bagian dari pesanan ini.']);
                    }
                    $line->update(['ready' => $item['ready']]);
                }
            }

            $wasTerminal = $order->status->isTerminal();
            $updateFields = ['status' => $nextStatus];
            if (isset($data['paymentStatus'])) {
                if ($nextStatus === OrderStatus::Cancelled || $order->status === OrderStatus::Cancelled) {
                    throw ValidationException::withMessages(['paymentStatus' => 'Pesanan yang dibatalkan tidak dapat dikonfirmasi pembayarannya.']);
                }
                $updateFields['payment_status'] = $data['paymentStatus'];
            }
            if ($nextStatus === OrderStatus::Cooking) {
                $updateFields['accepted_at'] = $order->accepted_at ?? now();
                $updateFields['cooking_at'] = $order->cooking_at ?? now();
            } elseif ($nextStatus === OrderStatus::Ready) {
                $updateFields['accepted_at'] = $order->accepted_at ?? now();
                $updateFields['cooking_at'] = $order->cooking_at ?? now();
                $updateFields['ready_at'] = $order->ready_at ?? now();
            } elseif ($nextStatus === OrderStatus::Completed) {
                $updateFields['accepted_at'] = $order->accepted_at ?? now();
                $updateFields['cooking_at'] = $order->cooking_at ?? now();
                $updateFields['ready_at'] = $order->ready_at ?? now();
                $updateFields['completed_at'] = $order->completed_at ?? now();
            }
            $order->update($updateFields);
            if (in_array($nextStatus, [OrderStatus::Ready, OrderStatus::Completed], true)) {
                $order->items()->update(['ready' => true]);
            }

            if (! $wasTerminal && $nextStatus->isTerminal() && $order->restaurant_table_id) {
                $table = RestaurantTable::query()->lockForUpdate()->findOrFail($order->restaurant_table_id);
                $remainingOrder = $table->orders()->active()->latest('id')->first();
                $table->update([
                    'status' => $remainingOrder ? 'occupied' : 'cleaning',
                    'active_ticket' => $remainingOrder?->ticket_number,
                    'occupied_at' => $remainingOrder ? $table->occupied_at : null,
                ]);
                if (! $remainingOrder) {
                    $openLogs = DB::table('table_occupancy_logs')
                        ->where('restaurant_table_id', $table->id)
                        ->whereNull('ended_at')
                        ->get(['id', 'started_at']);
                    $now = now();
                    foreach ($openLogs as $log) {
                        $mins = max(1, (int) round((strtotime((string) $now) - strtotime((string) $log->started_at)) / 60));
                        DB::table('table_occupancy_logs')->where('id', $log->id)->update([
                            'ended_at' => $now,
                            'duration_minutes' => $mins,
                            'updated_at' => $now,
                        ]);
                    }
                }
            }

            return $order->load(['items', 'restaurantTable']);
        }, attempts: 3);
    }
}
