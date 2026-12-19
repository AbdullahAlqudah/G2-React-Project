<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\PurchaseHistoryRequest;
use App\Http\Resources\Marketplace\PurchaseOrderResource;
use App\Services\Marketplace\PurchaseHistoryService;
use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class PurchaseHistoryController extends Controller
{
    public function index(PurchaseHistoryRequest $request, PurchaseHistoryService $service)
    {
        return PurchaseOrderResource::collection($service->index($request->user(), $request->validated()));
    }

    public function show(Request $request, string $orderId, PurchaseHistoryService $service)
    {
        Gate::authorize('viewAny', Order::class);
        abort_unless(preg_match('/^[1-9][0-9]{0,17}$/', $orderId), 404);
        $order = $service->show($request->user(), $orderId);
        Gate::authorize('view', $order);

        return new PurchaseOrderResource($order);
    }
}
