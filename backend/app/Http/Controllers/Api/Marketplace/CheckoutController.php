<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Services\Student\StudentOverview;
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

        $courses = [];
        if ($order->status === OrderStatus::Paid && $order->paid_at !== null) {
            $courses = app(StudentOverview::class)->eligible($request->user())
                ->whereIn('order_item_id', $order->items()->select('id'))
                ->with('course:id,title')->get()
                ->map(fn ($enrollment) => ['id' => $enrollment->course_id, 'title' => $enrollment->course->title])
                ->values()->all();
        }

        return response()->json(['data' => [
            ...$order->only(['id', 'status', 'total', 'currency', 'paid_at']),
            'learning_courses' => $courses,
        ]]);
    }
}
