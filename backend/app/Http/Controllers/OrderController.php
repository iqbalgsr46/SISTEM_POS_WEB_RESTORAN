<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Enums\OrderSource;
use App\Http\Middleware\SignedIdentity;
use App\Http\Requests\StoreOrderRequest;
use App\Http\Requests\UpdateOrderRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\StaffAccount;
use App\Models\User;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'id' => ['sometimes', 'string', 'max:80'],
            'source' => ['sometimes', Rule::enum(OrderSource::class)],
            'date' => ['sometimes', 'date_format:Y-m-d'],
            'status' => ['sometimes', Rule::in(['active', ...array_column(OrderStatus::cases(), 'value')])],
        ]);
        $query = Order::query()->with(['items', 'restaurantTable'])->where('is_simulation', false);

        if (isset($filters['id'])) {
            // Only middleware-approved staff may resolve human-readable tickets.
            // A public-looking ticket must never act as an anonymous capability.
            if ($request->attributes->has('staff')) {
                $query->withIdentifier($filters['id']);
            } else {
                $query->where('public_id', $filters['id']);
            }

            return response()->json(new OrderResource($query->firstOrFail()));
        }

        if (($filters['status'] ?? null) === 'active') {
            $query->active();
        } elseif (isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (isset($filters['source'])) {
            $query->where('source', $filters['source']);
        }
        if (isset($filters['date'])) {
            // UI filters calendar days in Jakarta; storage timestamps remain UTC.
            $start = \Carbon\CarbonImmutable::createFromFormat('!Y-m-d', $filters['date'], 'Asia/Jakarta')->utc();
            $query->where('created_at', '>=', $start)->where('created_at', '<', $start->addDay());
        }

        return response()->json(OrderResource::collection($query->latest('id')->get()));
    }

    public function store(StoreOrderRequest $request, OrderService $orders): JsonResponse
    {
        $validated = $request->validated();
        if (($validated['source'] ?? null) === OrderSource::Cashier->value) {
            abort_unless($request->header('X-Staff-Identity'), 401, 'Autentikasi kasir diperlukan untuk pesanan Kasir Fisik.');
            $staffClaims = SignedIdentity::verifyHeader($request, 'X-Staff-Identity');
            $staff = is_array($staffClaims) && ($staffClaims['purpose'] ?? '') === 'staff'
                ? StaffAccount::findByIdentitySub($staffClaims['sub'] ?? null)
                : null;
            abort_unless(
                $staff && $staff->status === 'approved' && in_array($staff->role, ['admin', 'cashier'], true),
                403,
                'Akses ditolak untuk pesanan Kasir Fisik.'
            );
        }

        $customer = null;
        $claims = SignedIdentity::verifyHeader($request, 'X-Customer-Identity');
        if (is_array($claims) && ($claims['purpose'] ?? '') === 'customer' && is_int($claims['user_id'] ?? null) && $claims['user_id'] > 0) {
            $customer = User::query()->where('id', $claims['user_id'])->where('role', 'CUSTOMER')->first();
        }

        return response()->json(new OrderResource($orders->create($validated, $customer)), 201);
    }

    public function update(UpdateOrderRequest $request, OrderService $orders): JsonResponse
    {
        return response()->json(new OrderResource($orders->update($request->validated())));
    }
}
