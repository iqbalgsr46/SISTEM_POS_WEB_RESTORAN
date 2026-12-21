<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Shift extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'opened_at' => 'datetime',
            'closed_at' => 'datetime',
            'opening_cash' => 'integer',
            'expected_cash' => 'integer',
            'actual_cash' => 'integer',
            'cash_difference' => 'integer',
            'total_orders' => 'integer',
            'paid_orders' => 'integer',
            'cancelled_orders' => 'integer',
            'cash_sales' => 'integer',
            'qris_sales' => 'integer',
            'total_sales' => 'integer',
        ];
    }

    public function staffAccount(): BelongsTo
    {
        return $this->belongsTo(StaffAccount::class);
    }
}
