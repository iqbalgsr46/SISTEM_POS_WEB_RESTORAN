<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const AUDIT_FIELDS = [
        'title', 'category', 'agenda_date', 'is_all_day',
        'start_time', 'end_time', 'description', 'deleted_at',
        'CompanyCode', 'Status', 'IsDeleted', 'CreatedBy', 'CreatedDate',
        'LastUpdatedBy', 'LastUpdatedDate',
    ];

    public function up(): void
    {
        if (! Schema::hasTable('restaurant_agendas')) {
            Schema::create('restaurant_agendas', function (Blueprint $table) {
                $table->id();
                $table->string('title', 160);
                $table->string('category', 32);
                $table->date('agenda_date');
                $table->boolean('is_all_day')->default(false);
                $table->time('start_time')->nullable();
                $table->time('end_time')->nullable();
                $table->text('description')->nullable();
                $table->softDeletes();
                $table->timestamps();
                $table->string('CompanyCode', 32)->default('ELON01');
                $table->tinyInteger('Status')->default(1)->nullable();
                $table->tinyInteger('IsDeleted')->default(0)->nullable();
                $table->string('CreatedBy', 32)->default('admin')->nullable();
                $table->dateTime('CreatedDate')->nullable();
                $table->string('LastUpdatedBy', 32)->nullable();
                $table->dateTime('LastUpdatedDate')->nullable();

                $table->index(['agenda_date', 'start_time'], 'ra_date_time_idx');
                $table->index('category', 'ra_category_idx');
            });
        }

        if (DB::getDriverName() !== 'mysql') {
            return;
        }

        if (! Schema::hasTable('restaurant_agenda_histories')) {
            Schema::create('restaurant_agenda_histories', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('agenda_id');
                $table->string('field', 80);
                $table->text('old_value')->nullable();
                $table->text('new_value')->nullable();
                $table->string('changed_by', 255)->nullable();
                $table->dateTime('changed_at');
                $table->string('source', 20)->default('mysql');
                $table->index(['agenda_id', 'changed_at'], 'rah_entity_time_idx');
                $table->index('field', 'rah_field_idx');
            });
        }

        $prefix = 'INSERT INTO restaurant_agenda_histories '
            .'(agenda_id, field, old_value, new_value, changed_by, changed_at, source) ';

        $insertLines = [];
        $updateLines = [];

        foreach (self::AUDIT_FIELDS as $field) {
            $column = '`'.$field.'`';
            $insertLines[] = $prefix."VALUES (NEW.id, '".$field."', NULL, "
                .'CAST(NEW.'.$column." AS CHAR), COALESCE(NULLIF(NEW.CreatedBy, ''), USER()), "
                ."COALESCE(NEW.CreatedDate, UTC_TIMESTAMP()), 'mysql');";

            $updateLines[] = 'IF NOT (OLD.'.$column.' <=> NEW.'.$column.') THEN '.$prefix
                ."VALUES (NEW.id, '".$field."', "
                .'CAST(OLD.'.$column.' AS CHAR), CAST(NEW.'.$column.' AS CHAR), '
                ."COALESCE(NULLIF(NEW.LastUpdatedBy, ''), USER()), UTC_TIMESTAMP(), 'mysql'); END IF;";
        }

        DB::unprepared('DROP TRIGGER IF EXISTS restaurant_agendas_ai_audit');
        DB::unprepared('DROP TRIGGER IF EXISTS restaurant_agendas_au_audit');

        DB::unprepared(
            'CREATE TRIGGER restaurant_agendas_ai_audit AFTER INSERT ON restaurant_agendas FOR EACH ROW BEGIN '
            .implode(' ', $insertLines).' END'
        );

        DB::unprepared(
            'CREATE TRIGGER restaurant_agendas_au_audit AFTER UPDATE ON restaurant_agendas FOR EACH ROW BEGIN '
            .implode(' ', $updateLines).' END'
        );
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::unprepared('DROP TRIGGER IF EXISTS restaurant_agendas_ai_audit');
            DB::unprepared('DROP TRIGGER IF EXISTS restaurant_agendas_au_audit');
            Schema::dropIfExists('restaurant_agenda_histories');
        }
        Schema::dropIfExists('restaurant_agendas');
    }
};
