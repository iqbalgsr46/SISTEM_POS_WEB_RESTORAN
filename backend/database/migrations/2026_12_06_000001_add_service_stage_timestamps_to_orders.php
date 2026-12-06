<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'accepted_at')) {
                $table->timestamp('accepted_at')->nullable()->after('created_at');
            }
            if (! Schema::hasColumn('orders', 'cooking_at')) {
                $table->timestamp('cooking_at')->nullable()->after('accepted_at');
            }
            if (! Schema::hasColumn('orders', 'ready_at')) {
                $table->timestamp('ready_at')->nullable()->after('cooking_at');
            }
            if (! Schema::hasColumn('orders', 'completed_at')) {
                $table->timestamp('completed_at')->nullable()->after('ready_at');
            }
        });

        if (Schema::hasTable('report_settings')) {
            $now = now();
            $defaults = [
                'service_target_cashier_min' => '2',
                'service_target_kitchen_min' => '10',
                'service_target_completion_min' => '15',
            ];
            foreach ($defaults as $key => $val) {
                DB::table('report_settings')->updateOrInsert(
                    ['key' => $key],
                    ['value' => $val, 'updated_by' => 'SYSTEM_MIGRATION', 'created_at' => $now, 'updated_at' => $now]
                );
            }
        }
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $cols = array_filter(
                ['accepted_at', 'cooking_at', 'ready_at', 'completed_at'],
                fn ($col) => Schema::hasColumn('orders', $col)
            );
            if ($cols) {
                $table->dropColumn($cols);
            }
        });
    }
};
