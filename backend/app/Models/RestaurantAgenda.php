<?php

namespace App\Models;

use App\Models\Traits\HasDefaultFields;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class RestaurantAgenda extends Model
{
    use HasDefaultFields;
    use SoftDeletes;

    protected $fillable = [
        'title',
        'category',
        'agenda_date',
        'is_all_day',
        'start_time',
        'end_time',
        'description',
        'CompanyCode',
        'Status',
        'IsDeleted',
        'CreatedBy',
        'CreatedDate',
        'LastUpdatedBy',
        'LastUpdatedDate',
    ];

    protected function casts(): array
    {
        return [
            'is_all_day' => 'boolean',
        ];
    }
}
