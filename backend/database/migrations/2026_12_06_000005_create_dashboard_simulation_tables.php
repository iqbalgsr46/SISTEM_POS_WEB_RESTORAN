<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('dashboard_sim_orders')) {
            Schema::create('dashboard_sim_orders', function (Blueprint $table) {
                $table->id();
                $table->date('sim_date')->index();
                $table->string('public_id', 64)->unique();
                $table->string('ticket_number', 64)->nullable();
                $table->string('source', 24)->default('DINE_IN');
                $table->string('table_number', 16)->nullable();
                $table->string('customer_name', 120)->nullable();
                $table->unsignedSmallInteger('guest_count')->default(1);
                $table->string('status', 24)->default('COMPLETED')->index();
                $table->string('payment_method', 24)->default('QRIS');
                $table->string('payment_status', 24)->default('PAID');
                $table->unsignedInteger('total_amount')->default(0);
                $table->unsignedSmallInteger('item_count')->default(1);
                $table->string('cancel_reason', 255)->nullable();
                $table->string('cancelled_by', 24)->nullable();
                $table->string('cashier_name', 120)->default('Kasir Simulasi');
                $table->timestamp('accepted_at')->nullable();
                $table->timestamp('cooking_at')->nullable();
                $table->timestamp('ready_at')->nullable();
                $table->timestamp('completed_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('dashboard_sim_order_items')) {
            Schema::create('dashboard_sim_order_items', function (Blueprint $table) {
                $table->id();
                $table->foreignId('dashboard_sim_order_id')
                    ->constrained('dashboard_sim_orders')
                    ->cascadeOnDelete();
                $table->unsignedBigInteger('menu_item_id')->nullable();
                $table->string('name', 160);
                $table->string('category_id', 64)->nullable();
                $table->unsignedSmallInteger('quantity')->default(1);
                $table->unsignedInteger('unit_price')->default(0);
                $table->string('station', 32)->default('kitchen');
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('dashboard_sim_order_items');
        Schema::dropIfExists('dashboard_sim_orders');
    }
};
