<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\StoreCartRequest;
use App\Http\Resources\Marketplace\CartResource;
use App\Models\SavedCourse;
use App\Services\Marketplace\CartService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class CartController extends Controller
{
    public function index(Request $request, CartService $cart): CartResource
    {
        Gate::authorize('viewAny', SavedCourse::class);

        return new CartResource($cart->index($request->user()));
    }

    public function store(StoreCartRequest $request, CartService $cart)
    {
        $created = $cart->add($request->user(), (int) $request->validated('course_id'));

        return (new CartResource($cart->index($request->user())))->response()->setStatusCode($created ? 201 : 200);
    }

    public function move(StoreCartRequest $request, CartService $cart)
    {
        $created = $cart->moveFromWishlist($request->user(), (int) $request->validated('course_id'));

        return (new CartResource($cart->index($request->user())))->response()->setStatusCode($created ? 201 : 200);
    }

    public function clear(Request $request, CartService $cart)
    {
        Gate::authorize('delete', SavedCourse::class);
        $cart->clear($request->user());

        return response()->noContent();
    }

    public function destroy(Request $request, string $courseId, CartService $cart)
    {
        Gate::authorize('delete', SavedCourse::class);
        abort_if(strlen($courseId) > 19 || ! preg_match('/^[1-9][0-9]*$/', $courseId) || (strlen($courseId) === 19 && strcmp($courseId, '9223372036854775807') > 0), 404);

        $cart->remove($request->user(), $courseId);

        return response()->noContent();
    }
}
