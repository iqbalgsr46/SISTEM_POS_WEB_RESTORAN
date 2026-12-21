<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\Shift;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ShiftController extends Controller
{
    public function index(): JsonResponse
    {
        $activeShift = Shift::query()
            ->where('status', 'open')
            ->latest('id')
            ->first();

        $activeSummary = $activeShift ? $this->computeSummary($activeShift) : null;

        $recentShifts = Shift::query()
            ->where('status', 'closed')
            ->latest('id')
            ->limit(20)
            ->get()
            ->map(fn (Shift $shift) => $this->present($shift))
            ->values();

        $activeOrderCount = Order::query()
            ->where('is_simulation', false)
            ->active()
            ->count();

        $unpaidCashCount = Order::query()
            ->where('is_simulation', false)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereRaw('UPPER(payment_method) IN (?, ?)', ['CASH', 'TUNAI'])
            ->whereRaw('UPPER(payment_status) != ?', ['PAID'])
            ->count();

        return response()->json([
            'activeShift' => $activeShift ? $this->present($activeShift) : null,
            'activeSummary' => $activeSummary,
            'recentShifts' => $recentShifts,
            'activeOrderCount' => $activeOrderCount,
            'unpaidCashCount' => $unpaidCashCount,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'openingCash' => ['required', 'integer', 'min:0', 'max:100000000'],
            'shiftLabel' => ['nullable', 'string', 'max:60'],
        ]);

        $staff = $request->attributes->get('staff');

        $shift = DB::transaction(function () use ($data, $staff) {
            $existing = Shift::query()->where('status', 'open')->lockForUpdate()->first();
            if ($existing) {
                throw ValidationException::withMessages([
                    'shift' => 'Masih ada shift aktif atas nama '.$existing->cashier_name.'. Tutup shift tersebut terlebih dahulu.',
                ]);
            }

            $nowJakarta = CarbonImmutable::now('Asia/Jakarta');
            $defaultLabel = $this->defaultShiftLabel($nowJakarta->hour);
            $label = trim((string) ($data['shiftLabel'] ?? '')) ?: $defaultLabel;

            return Shift::create([
                'public_id' => 'SHF-'.Str::ulid(),
                'staff_account_id' => $staff?->id,
                'cashier_name' => $staff?->name ?: 'Kasir',
                'shift_label' => $label,
                'status' => 'open',
                'opened_at' => now(),
                'opening_cash' => (int) $data['openingCash'],
                'expected_cash' => (int) $data['openingCash'],
            ]);
        });

        return response()->json([
            'shift' => $this->present($shift),
            'summary' => $this->computeSummary($shift),
        ], 201);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'id' => ['required', 'string', 'max:64'],
            'actualCash' => ['required', 'integer', 'min:0', 'max:100000000'],
            'handoverNotes' => ['nullable', 'string', 'max:500'],
        ]);

        $staff = $request->attributes->get('staff');

        $shift = DB::transaction(function () use ($data, $staff) {
            $shift = Shift::query()->where('public_id', $data['id'])->lockForUpdate()->firstOrFail();
            if ($shift->status !== 'open') {
                throw ValidationException::withMessages([
                    'id' => 'Shift ini sudah ditutup sebelumnya.',
                ]);
            }

            $closedAt = now();
            $summary = $this->computeSummary($shift, $closedAt);
            $actualCash = (int) $data['actualCash'];
            $expectedCash = $summary['expectedCash'];

            $shift->update([
                'status' => 'closed',
                'closed_at' => $closedAt,
                'expected_cash' => $expectedCash,
                'actual_cash' => $actualCash,
                'cash_difference' => $actualCash - $expectedCash,
                'total_orders' => $summary['totalOrders'],
                'paid_orders' => $summary['paidOrders'],
                'cancelled_orders' => $summary['cancelledOrders'],
                'cash_sales' => $summary['cashSales'],
                'qris_sales' => $summary['qrisSales'],
                'total_sales' => $summary['totalSales'],
                'handover_notes' => trim((string) ($data['handoverNotes'] ?? '')) ?: null,
                'closed_by_name' => $staff?->name ?: $shift->cashier_name,
            ]);

            return $shift->fresh();
        });

        return response()->json([
            'shift' => $this->present($shift),
        ]);
    }

    private function computeSummary(Shift $shift, $until = null): array
    {
        $query = Order::query()
            ->where('is_simulation', false)
            ->where('created_at', '>=', $shift->opened_at);

        if ($until !== null) {
            $query->where('created_at', '<=', $until);
        } elseif ($shift->closed_at !== null) {
            $query->where('created_at', '<=', $shift->closed_at);
        }

        $orders = $query->get(['status', 'payment_method', 'payment_status', 'total_amount']);

        $totalOrders = $orders->count();
        $cancelledOrders = 0;
        $paidOrders = 0;
        $cashSales = 0;
        $qrisSales = 0;

        foreach ($orders as $order) {
            if ($order->status === OrderStatus::Cancelled) {
                $cancelledOrders++;
                continue;
            }
            if (strtoupper((string) $order->payment_status) !== 'PAID') {
                continue;
            }
            $paidOrders++;
            $amount = (int) $order->total_amount;
            $method = strtoupper((string) $order->payment_method);
            if ($method === 'CASH' || $method === 'TUNAI') {
                $cashSales += $amount;
            } else {
                $qrisSales += $amount;
            }
        }

        $totalSales = $cashSales + $qrisSales;

        return [
            'totalOrders' => $totalOrders,
            'paidOrders' => $paidOrders,
            'cancelledOrders' => $cancelledOrders,
            'cashSales' => $cashSales,
            'qrisSales' => $qrisSales,
            'totalSales' => $totalSales,
            'expectedCash' => (int) $shift->opening_cash + $cashSales,
        ];
    }

    private function defaultShiftLabel(int $jakartaHour): string
    {
        if ($jakartaHour >= 6 && $jakartaHour < 14) {
            return 'Shift Pagi';
        }
        if ($jakartaHour >= 14 && $jakartaHour < 18) {
            return 'Shift Sore';
        }
        return 'Shift Malam';
    }

    private function present(Shift $shift): array
    {
        return [
            'id' => $shift->public_id,
            'cashierName' => $shift->cashier_name,
            'shiftLabel' => $shift->shift_label,
            'status' => $shift->status,
            'openedAt' => $shift->opened_at?->toISOString(),
            'closedAt' => $shift->closed_at?->toISOString(),
            'openingCash' => $shift->opening_cash,
            'expectedCash' => $shift->expected_cash,
            'actualCash' => $shift->actual_cash,
            'cashDifference' => $shift->cash_difference,
            'totalOrders' => $shift->total_orders,
            'paidOrders' => $shift->paid_orders,
            'cancelledOrders' => $shift->cancelled_orders,
            'cashSales' => $shift->cash_sales,
            'qrisSales' => $shift->qris_sales,
            'totalSales' => $shift->total_sales,
            'handoverNotes' => $shift->handover_notes ?? '',
            'closedByName' => $shift->closed_by_name ?? '',
        ];
    }
}
