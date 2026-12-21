<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('staff_accounts') || Schema::hasColumn('staff_accounts', 'deleted_at')) {
            return;
        }

        Schema::table('staff_accounts', function (Blueprint $table) {
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('staff_accounts') || ! Schema::hasColumn('staff_accounts', 'deleted_at')) {
            return;
        }

        Schema::table('staff_accounts', function (Blueprint $table) {
            $table->dropSoftDeletes();
        });
    }
};
