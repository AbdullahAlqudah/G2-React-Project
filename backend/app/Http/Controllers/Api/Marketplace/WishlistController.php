<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\StoreWishlistRequest;
use App\Http\Resources\Marketplace\WishlistItemResource;
use App\Models\SavedCourse;
use App\Services\Marketplace\WishlistService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class WishlistController extends Controller
{
    public function index(Request $request, WishlistService $wishlist)
    {
        Gate::authorize('viewAny', SavedCourse::class);

        return WishlistItemResource::collection($wishlist->index($request->user()));
    }

    public function store(StoreWishlistRequest $request, WishlistService $wishlist)
    {
        $result = $wishlist->add($request->user(), (int) $request->validated('course_id'));

        return (new WishlistItemResource($result['item']))->response()->setStatusCode($result['created'] ? 201 : 200);
    }

    public function destroy(Request $request, string $courseId, WishlistService $wishlist)
    {
        Gate::authorize('delete', SavedCourse::class);
        abort_if(strlen($courseId) > 19 || ! preg_match('/^[1-9][0-9]*$/', $courseId) || (strlen($courseId) === 19 && strcmp($courseId, '9223372036854775807') > 0), 404);

        $wishlist->remove($request->user(), $courseId);

        return response()->noContent();
    }
}
