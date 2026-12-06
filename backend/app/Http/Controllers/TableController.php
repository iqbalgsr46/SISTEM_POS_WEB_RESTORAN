<?php

namespace App\Http\Controllers;

use App\Http\Resources\TableResource;
use App\Models\RestaurantTable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TableController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(TableResource::collection(RestaurantTable::query()->orderBy('number')->get()));
    }

    public function store(): JsonResponse
    {
        $table = DB::transaction(function () {
            $sequence = DB::table('restaurant_sequences')->where('name', 'table')->lockForUpdate()->first();
            $max = RestaurantTable::withTrashed()->get()->max(fn ($table) => (int) $table->number) ?? 0;
            $number = max($sequence->value, $max) + 1;
            if ($number > 999) {
                throw ValidationException::withMessages(['number' => 'Batas nomor meja 999 telah tercapai.']);
            }
            DB::table('restaurant_sequences')->where('name', 'table')->update(['value' => $number]);
            return RestaurantTable::create(['number' => str_pad((string) $number, 2, '0', STR_PAD_LEFT), 'status' => 'available']);
        }, attempts: 3);
        return response()->json(new TableResource($table), 201);
    }

    public function destroy(Request $request): JsonResponse
    {
        $data = $request->validate(['id' => ['required', 'integer', 'min:1']]);
        DB::transaction(function () use ($data) {
            $table = RestaurantTable::query()->lockForUpdate()->findOrFail($data['id']);
            if ($table->orders()->active()->exists()) {
                throw ValidationException::withMessages(['id' => 'Selesaikan atau batalkan pesanan aktif sebelum mengarsipkan meja.']);
            }
            $table->delete();
        });
        return response()->json(['message' => 'Meja diarsipkan.']);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'id' => ['required', 'integer', 'min:1'],
            'status' => ['required', Rule::in(['available', 'occupied', 'cleaning'])],
        ]);
        $table = DB::transaction(function () use ($data) {
            $table = RestaurantTable::query()->lockForUpdate()->findOrFail($data['id']);
            if ($data['status'] !== 'occupied' && $table->orders()->active()->exists()) {
                throw ValidationException::withMessages(['status' => 'Selesaikan pesanan aktif sebelum mengosongkan meja.']);
            }

            $wasOccupied = $table->status === 'occupied';
            $table->status = $data['status'];
            if ($data['status'] !== 'occupied') {
                $table->active_ticket = null;
                $table->occupied_at = null;
            } else {
                $table->occupied_at = $table->occupied_at ?? now();
            }
            $table->save();

            if (! $wasOccupied && $data['status'] === 'occupied') {
                DB::table('table_occupancy_logs')->insert([
                    'restaurant_table_id' => $table->id,
                    'occupancy_status' => 'occupied',
                    'started_at' => now(),
                    'is_simulation' => false,
                    'created_at' => now(),
                    'updated_at' => now(),
                    'CompanyCode' => 'ELON01',
                    'Status' => 1,
                    'IsDeleted' => 0,
                    'CreatedBy' => 'CASHIER',
                    'CreatedDate' => now(),
                ]);
            } elseif ($wasOccupied && $data['status'] !== 'occupied') {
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

            return $table;
        });

        return response()->json(new TableResource($table));
    }
}
