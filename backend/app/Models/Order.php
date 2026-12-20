<?php

namespace App\Models;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\Traits\HasDefaultFields;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    use HasDefaultFields;

    protected $fillable = [
        'public_id', 'ticket_number', 'source', 'restaurant_table_id', 'user_id', 'customer_name',
        'customer_phone', 'guest_count', 'notes', 'cancel_reason', 'status', 'payment_method', 'payment_status',
        'subtotal', 'service_fee', 'tax_amount', 'total_amount', 'refund_amount', 'is_simulation',
        'accepted_at', 'cooking_at', 'ready_at', 'completed_at',
        'CompanyCode', 'Status', 'IsDeleted', 'CreatedBy', 'CreatedDate', 'LastUpdatedBy', 'LastUpdatedDate',
    ];

    protected function casts(): array
    {
        return [
            'source' => OrderSource::class,
            'status' => OrderStatus::class,
            'is_simulation' => 'boolean',
            'accepted_at' => 'datetime',
            'cooking_at' => 'datetime',
            'ready_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class)->orderBy('id');
    }

    public function restaurantTable(): BelongsTo
    {
        return $this->belongsTo(RestaurantTable::class)->withTrashed();
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function scopeActive(Builder $query): void
    {
        $query->whereNotIn('status', [OrderStatus::Completed->value, OrderStatus::Cancelled->value]);
    }

    public function scopeWithIdentifier(Builder $query, string $identifier): void
    {
        $query->where(fn (Builder $q) => $q->where('public_id', $identifier)->orWhere('ticket_number', $identifier));
    }
}
