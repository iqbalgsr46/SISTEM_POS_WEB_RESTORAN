<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('staff_accounts', function (Blueprint $table) {
            $table->string('google_sub')->nullable()->change();
            $table->string('email')->nullable()->change();

            if (! Schema::hasColumn('staff_accounts', 'username')) {
                $table->string('username', 64)->nullable()->unique()->after('email');
            }
            if (! Schema::hasColumn('staff_accounts', 'password')) {
                $table->string('password', 255)->nullable()->after('username');
            }
            if (! Schema::hasColumn('staff_accounts', 'auth_provider')) {
                $table->string('auth_provider', 16)->default('google')->after('password');
            }
        });
    }

    public function down(): void
    {
        Schema::table('staff_accounts', function (Blueprint $table) {
            $drop = [];
            foreach (['auth_provider', 'password', 'username'] as $col) {
                if (Schema::hasColumn('staff_accounts', $col)) {
                    $drop[] = $col;
                }
            }
            if ($drop) {
                $table->dropColumn($drop);
            }
        });
    }
};
