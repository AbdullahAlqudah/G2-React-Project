<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('courses', function (Blueprint $table) {
            $table->unsignedInteger('moderation_version')
                ->default(0);
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->unsignedInteger('moderation_version')
                ->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->dropColumn('moderation_version');
        });

        Schema::table('courses', function (Blueprint $table) {
            $table->dropColumn('moderation_version');
        });
    }
};
