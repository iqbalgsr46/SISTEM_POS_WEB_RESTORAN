<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'guest_count')) {
                $table->unsignedSmallInteger('guest_count')->nullable()->after('customer_phone');
            }
            if (! Schema::hasColumn('orders', 'refund_amount')) {
                $table->unsignedInteger('refund_amount')->default(0)->after('total_amount');
            }
            if (! Schema::hasColumn('orders', 'cancel_reason')) {
                $table->string('cancel_reason', 255)->nullable()->after('notes');
            }
        });

        if (! Schema::hasTable('report_settings')) {
            Schema::create('report_settings', function (Blueprint $table) {
                $table->string('key', 80)->primary();
                $table->text('value')->nullable();
                $table->string('updated_by', 120)->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('report_settings');

        Schema::table('orders', function (Blueprint $table) {
            $cols = array_filter(
                ['guest_count', 'refund_amount', 'cancel_reason'],
                fn ($col) => Schema::hasColumn('orders', $col)
            );
            if ($cols) {
                $table->dropColumn($cols);
            }
        });
    }
};
