<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\CareerGoalRequest;
use App\Models\AiSession;
use App\Models\User;
use App\Services\Marketplace\CourseRecommendationService;
use App\Services\Marketplace\StudentSkillGapService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class CourseRecommendationController extends Controller
{
    public function show(Request $request, StudentSkillGapService $gap)
    {
        Gate::authorize('useMarketplace', AiSession::class);

        return response()->json(['data' => [...$gap->context($request->user()), 'career_paths' => $gap->paths()]]);
    }

    public function goal(CareerGoalRequest $request, StudentSkillGapService $gap)
    {
        $student = DB::transaction(function () use ($request) {
            $student = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            Gate::forUser($student)->authorize('useMarketplace', AiSession::class);
            $student->update(['career_path_id' => $request->validated('career_path_id')]);

            return $student;
        });

        return response()->json(['data' => [...$gap->context($student), 'career_paths' => $gap->paths()]]);
    }

    public function generate(Request $request, CourseRecommendationService $service)
    {
        Gate::authorize('useMarketplace', AiSession::class);
        abort_if($request->except('locale') !== [], 422, 'Recommendation inputs are derived from your account.');

        return response()->json(['data' => $service->generate($request->user(), $request->validate(['locale' => ['sometimes', 'string', 'in:ar,en']])['locale'] ?? 'en')]);
    }
}
