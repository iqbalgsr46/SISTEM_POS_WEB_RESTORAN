<?php

namespace App\Models;

use App\Models\Traits\HasDefaultFields;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class StaffAccount extends Model
{
    use HasDefaultFields, SoftDeletes;

    protected $guarded = ['id'];

    protected $hidden = ['google_sub', 'password'];

    public static function findByIdentitySub(?string $sub): ?self
    {
        if (! is_string($sub) || $sub === '') {
            return null;
        }

        if (preg_match('/\Alocal:(\d+)\z/', $sub, $matches)) {
            return self::query()
                ->where('id', (int) $matches[1])
                ->where('auth_provider', 'local')
                ->first();
        }

        return self::query()
            ->where('google_sub', $sub)
            ->first();
    }
}
