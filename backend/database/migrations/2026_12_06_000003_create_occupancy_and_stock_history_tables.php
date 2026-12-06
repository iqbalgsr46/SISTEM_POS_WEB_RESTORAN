<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('table_occupancy_logs')) {
            Schema::create('table_occupancy_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('restaurant_table_id')->constrained('restaurant_tables')->cascadeOnDelete();
                $table->foreignId('order_id')->nullable()->constrained('orders')->nullOnDelete();
                $table->string('occupancy_status', 20)->default('occupied');
                $table->unsignedSmallInteger('guest_count')->nullable();
                $table->timestamp('started_at');
                $table->timestamp('ended_at')->nullable();
                $table->unsignedInteger('duration_minutes')->nullable();
                $table->boolean('is_simulation')->default(false);
                $table->timestamps();
                $table->string('CompanyCode', 32)->default('ELON01');
                $table->tinyInteger('Status')->default(1)->nullable();
                $table->tinyInteger('IsDeleted')->default(0)->nullable();
                $table->string('CreatedBy', 32)->default('admin')->nullable();
                $table->dateTime('CreatedDate')->nullable();
                $table->string('LastUpdatedBy', 32)->nullable();
                $table->dateTime('LastUpdatedDate')->nullable();

                $table->index(['is_simulation', 'started_at', 'ended_at'], 'tol_sim_time_idx');
                $table->index(['restaurant_table_id', 'ended_at'], 'tol_table_open_idx');
            });
        }

        if (! Schema::hasTable('stock_availability_histories')) {
            Schema::create('stock_availability_histories', function (Blueprint $table) {
                $table->id();
                $table->string('stock_id', 80);
                $table->boolean('available');
                $table->string('changed_by', 64)->nullable();
                $table->timestamp('changed_at');
                $table->timestamps();

                $table->index(['stock_id', 'changed_at'], 'sah_stock_time_idx');
            });

            // Seed initial availability snapshot for existing stocks
            $now = now();
            $stocks = DB::table('stocks')->get(['id', 'available', 'CreatedBy', 'created_at']);
            $rows = [];
            foreach ($stocks as $s) {
                $rows[] = [
                    'stock_id' => $s->id,
                    'available' => (bool) $s->available,
                    'changed_by' => $s->CreatedBy ?? 'SYSTEM_MIGRATION',
                    'changed_at' => $s->created_at ?? $now,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
            if ($rows) {
                DB::table('stock_availability_histories')->insert($rows);
            }
        }

        if (DB::getDriverName() === 'mysql') {
            DB::unprepared('DROP TRIGGER IF EXISTS stocks_ai_availability');
            DB::unprepared('DROP TRIGGER IF EXISTS stocks_au_availability');

            DB::unprepared(
                "CREATE TRIGGER stocks_ai_availability AFTER INSERT ON stocks FOR EACH ROW BEGIN "
                ."INSERT INTO stock_availability_histories (stock_id, available, changed_by, changed_at, created_at, updated_at) "
                ."VALUES (NEW.id, NEW.available, COALESCE(NULLIF(NEW.CreatedBy, ''), USER()), UTC_TIMESTAMP(), UTC_TIMESTAMP(), UTC_TIMESTAMP()); END"
            );

            DB::unprepared(
                "CREATE TRIGGER stocks_au_availability AFTER UPDATE ON stocks FOR EACH ROW BEGIN "
                ."IF NOT (OLD.available <=> NEW.available) THEN "
                ."INSERT INTO stock_availability_histories (stock_id, available, changed_by, changed_at, created_at, updated_at) "
                ."VALUES (NEW.id, NEW.available, COALESCE(NULLIF(NEW.LastUpdatedBy, ''), USER()), UTC_TIMESTAMP(), UTC_TIMESTAMP(), UTC_TIMESTAMP()); END IF; END"
            );
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::unprepared('DROP TRIGGER IF EXISTS stocks_ai_availability');
            DB::unprepared('DROP TRIGGER IF EXISTS stocks_au_availability');
        }
        Schema::dropIfExists('stock_availability_histories');
        Schema::dropIfExists('table_occupancy_logs');
    }
};
