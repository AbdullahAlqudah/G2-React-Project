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
            $table->enum('status', [
                'pending',
                'paid',
                'failed',
                'cancelled',
                'refunded',
                'refund_pending',
            ])->default('pending')->change();

            $table->string('stripe_refund_id')
                ->nullable()->unique();

            $table->text('refund_reason')->nullable();

            $table->dateTime('refunded_at')->nullable();
        });
    }

    public function down(): void
    {
        if (DB::table('orders')
            ->where('status', 'refund_pending')->exists()) {
            throw new RuntimeException(
                'Resolve pending refunds before rollback.'
            );
        }

        Schema::table('orders', function (Blueprint $table) {
            $table->enum('status', [
                'pending',
                'paid',
                'failed',
                'cancelled',
                'refunded',
            ])->default('pending')->change();

            $table->dropUnique(['stripe_refund_id']);

            $table->dropColumn([
                'stripe_refund_id',
                'refund_reason',
                'refunded_at',
            ]);
        });
    }
};
