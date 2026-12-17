<?php

namespace App\Http\Controllers\Api\Student;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Student\UpdateCareerGoalRequest;
use App\Http\Resources\CareerPathResource;
use App\Models\CareerPath;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CareerGoalController extends Controller
{
    // Display all career paths
    public function index(): JsonResponse
    {
        $careerPaths = CareerPath::with('skills')
            ->withCount('skills')
            ->orderBy('title')
            ->get();

        return response()->json([
            'success' => true,
            'data' => CareerPathResource::collection($careerPaths),
        ]);
    }

    // Display a specific career path
    public function show(CareerPath $careerPath): JsonResponse
    {
        $careerPath->load('skills')->loadCount('skills');

        return response()->json([
            'success' => true,
            'data' => new CareerPathResource($careerPath),
        ]);
    }

    // Display student's current career goal
    public function current(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()->role === UserRole::Student,
            403
        );

        $careerPath = $request->user()
            ->careerPath()
            ->with('skills')
            ->withCount('skills')
            ->first();

        return response()->json([
            'success' => true,
            'data' => $careerPath
                ? new CareerPathResource($careerPath)
                : null,
        ]);
    }

    // Select or change career goal
    public function update(
        UpdateCareerGoalRequest $request
    ): JsonResponse {
        $user = $request->user();

        $user->update($request->validated());

        $careerPath = $user->careerPath()
            ->with('skills')
            ->withCount('skills')
            ->first();

        return response()->json([
            'success' => true,
            'message' => 'Career goal updated successfully.',
            'data' => new CareerPathResource($careerPath),
        ]);
    }
}
