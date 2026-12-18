<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Models\SavedCourse;
use App\Http\Requests\Marketplace\StartCheckoutRequest;
use App\Services\Payment\CheckoutService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class CheckoutController extends Controller
{
    public function store(StartCheckoutRequest $request, CheckoutService $checkout)
    {
        return response()->json(['data' => $checkout->start($request->user())]);
    }

    public function show(Request $request, string $orderId)
    {
        Gate::authorize('viewAny', SavedCourse::class);
        abort_unless(preg_match('/^[1-9][0-9]{0,17}$/', $orderId), 404);
        $order = $request->user()->orders()->findOrFail($orderId);

        return response()->json(['data' => $order->only(['id', 'status', 'total', 'currency', 'paid_at'])]);
    }
}
