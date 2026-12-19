<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('courses', function (Blueprint $table) {
            $table->enum('status', [
                'draft',
                'published',
                'suspended',
                'pending_approval',
            ])->default('draft')->change();

            $table->text('suspension_reason')->nullable();
            $table->boolean('block_existing_students')->default(true);
            $table->dateTime('suspended_at')->nullable();
            $table->dateTime('approval_requested_at')->nullable();
            $table->text('approval_rejection_reason')->nullable();
        });
    }

    public function down(): void
    {
        DB::table('courses')
            ->where('status', 'pending_approval')
            ->update(['status' => 'suspended']);

        Schema::table('courses', function (Blueprint $table) {
            $table->enum('status', [
                'draft',
                'published',
                'suspended',
            ])->default('draft')->change();

            $table->dropColumn([
                'suspension_reason',
                'block_existing_students',
                'suspended_at',
                'approval_requested_at',
                'approval_rejection_reason',
            ]);
        });
    }
};