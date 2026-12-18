<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\FreeEnrollmentRequest;
use App\Http\Resources\Marketplace\EnrollmentStatusResource;
use App\Models\Enrollment;
use App\Services\Marketplace\FreeEnrollmentService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class FreeEnrollmentController extends Controller
{
    public function show(Request $request, string $courseId, FreeEnrollmentService $service)
    {
        Gate::authorize('viewAny', Enrollment::class);
        abort_unless(preg_match('/^[1-9][0-9]{0,17}$/', $courseId), 404);
        $enrollment = $service->status($request->user(), $courseId);

        return $enrollment ? new EnrollmentStatusResource($enrollment) : response()->json(['data' => null]);
    }

    public function store(FreeEnrollmentRequest $request, string $courseId, FreeEnrollmentService $service)
    {
        abort_unless(preg_match('/^[1-9][0-9]{0,17}$/', $courseId), 404);
        $result = $service->enroll($request->user(), $courseId);

        return (new EnrollmentStatusResource($result['enrollment']))->response()->setStatusCode($result['created'] ? 201 : 200);
    }
}
