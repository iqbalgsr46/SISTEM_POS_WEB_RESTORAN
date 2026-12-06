<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'is_simulation')) {
                $table->boolean('is_simulation')->default(false)->after('total_amount');
                $table->index(['is_simulation', 'created_at'], 'orders_is_simulation_created_at_idx');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'is_simulation')) {
                $table->dropIndex('orders_is_simulation_created_at_idx');
                $table->dropColumn('is_simulation');
            }
        });
    }
};
