<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('shifts')) {
            return;
        }

        Schema::create('shifts', function (Blueprint $table) {
            $table->id();
            $table->string('public_id', 64)->unique();
            $table->foreignId('staff_account_id')->nullable()->constrained('staff_accounts')->nullOnDelete();
            $table->string('cashier_name', 120);
            $table->string('shift_label', 60);
            $table->string('status', 16)->default('open')->index();
            $table->timestamp('opened_at')->index();
            $table->timestamp('closed_at')->nullable();
            $table->unsignedBigInteger('opening_cash')->default(0);
            $table->unsignedBigInteger('expected_cash')->default(0);
            $table->unsignedBigInteger('actual_cash')->nullable();
            $table->bigInteger('cash_difference')->nullable();
            $table->unsignedInteger('total_orders')->default(0);
            $table->unsignedInteger('paid_orders')->default(0);
            $table->unsignedInteger('cancelled_orders')->default(0);
            $table->unsignedBigInteger('cash_sales')->default(0);
            $table->unsignedBigInteger('qris_sales')->default(0);
            $table->unsignedBigInteger('total_sales')->default(0);
            $table->text('handover_notes')->nullable();
            $table->string('closed_by_name', 120)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shifts');
    }
};
