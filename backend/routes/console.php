<?php

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Services\Payment\RefundService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');
Artisan::command('payments:refund-pending', function () {
    $service = app(RefundService::class);

    Order::query()
        ->where('status', OrderStatus::RefundPending)
        ->chunkById(50, function ($orders) use ($service) {
            foreach ($orders as $order) {
                $service->process($order);
            }
        });

    $this->info('Pending refunds checked.');
})->purpose('Process eligible pending Stripe refunds');
