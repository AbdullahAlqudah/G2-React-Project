<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\StudentReviewRequest;
use App\Http\Resources\Marketplace\StudentReviewResource;
use App\Models\Review;
use App\Services\Marketplace\StudentReviewService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class StudentReviewController extends Controller
{
    public function show(Request $request, string $type, string $targetId, StudentReviewService $service)
    {
        Gate::authorize('viewAny', Review::class);
        $result = $service->status($request->user(), $type, $targetId);

        return response()->json(['data' => [
            'eligible' => $result['eligible'],
            'review' => $result['review'] ? new StudentReviewResource($result['review']) : null,
        ]]);
    }

    public function store(StudentReviewRequest $request, string $type, string $targetId, StudentReviewService $service)
    {
        return (new StudentReviewResource($service->mutate($request->user(), $type, $targetId, 'create', $request->validated())))
            ->response()->setStatusCode(201);
    }

    public function update(StudentReviewRequest $request, string $type, string $targetId, StudentReviewService $service)
    {
        return new StudentReviewResource($service->mutate($request->user(), $type, $targetId, 'update', $request->validated()));
    }

    public function destroy(Request $request, string $type, string $targetId, StudentReviewService $service)
    {
        Gate::authorize('viewAny', Review::class);
        $service->mutate($request->user(), $type, $targetId, 'delete');

        return response()->noContent();
    }
}
