<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Field yang dijejaki. created_at / updated_at internal sengaja dilewati.
     */
    private const FIELDS = [
        'channel', 'code', 'stock_id', 'name', 'category_id', 'category_title',
        'price', 'station', 'sort_order', 'details', 'deleted_at',
        'CompanyCode', 'Status', 'IsDeleted', 'CreatedBy', 'CreatedDate',
        'LastUpdatedBy', 'LastUpdatedDate',
    ];

    public function up(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            return;
        }
        if (! Schema::hasTable('menu_item_histories')) {
            Schema::create('menu_item_histories', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('menu_item_id');
                $table->string('channel', 20)->nullable();
                $table->string('code', 80)->nullable();
                $table->string('field', 80);
                $table->text('old_value')->nullable();
                $table->text('new_value')->nullable();
                $table->string('changed_by', 255)->nullable();
                $table->dateTime('changed_at');
                $table->string('source', 20)->default('mysql');
                $table->index(['menu_item_id', 'changed_at'], 'mih_entity_time_idx');
                $table->index('field', 'mih_field_idx');
            });
        }

        $prefix = 'INSERT INTO menu_item_histories '
            . '(menu_item_id, channel, code, field, old_value, new_value, changed_by, changed_at, source) ';

        $insertLines = [];
        $updateLines = [];

        foreach (self::FIELDS as $field) {
            $column = '`'.$field.'`';
            $insertLines[] = $prefix."VALUES (NEW.id, NEW.channel, NEW.code, '".$field."', NULL, "
                ."CAST(NEW.".$column." AS CHAR), COALESCE(NULLIF(NEW.CreatedBy, ''), USER()), "
                ."COALESCE(NEW.CreatedDate, UTC_TIMESTAMP()), 'mysql');";

            $updateLines[] = 'IF NOT (OLD.'.$column.' <=> NEW.'.$column.') THEN '.$prefix
                ."VALUES (NEW.id, NEW.channel, NEW.code, '".$field."', "
                ."CAST(OLD.".$column." AS CHAR), CAST(NEW.".$column." AS CHAR), "
                ."COALESCE(NULLIF(NEW.LastUpdatedBy, ''), USER()), UTC_TIMESTAMP(), 'mysql'); END IF;";
        }

        DB::unprepared('DROP TRIGGER IF EXISTS menu_items_ai_audit');
        DB::unprepared('DROP TRIGGER IF EXISTS menu_items_au_audit');

        DB::unprepared(
            'CREATE TRIGGER menu_items_ai_audit AFTER INSERT ON menu_items FOR EACH ROW BEGIN '
            .implode(' ', $insertLines).' END'
        );

        DB::unprepared(
            'CREATE TRIGGER menu_items_au_audit AFTER UPDATE ON menu_items FOR EACH ROW BEGIN '
            .implode(' ', $updateLines).' END'
        );
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            return;
        }
        DB::unprepared('DROP TRIGGER IF EXISTS menu_items_ai_audit');
        DB::unprepared('DROP TRIGGER IF EXISTS menu_items_au_audit');
        Schema::dropIfExists('menu_item_histories');
    }
};
