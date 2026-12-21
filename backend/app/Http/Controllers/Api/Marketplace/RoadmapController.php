<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Resources\Marketplace\RoadmapResource;
use App\Models\Roadmap;
use App\Services\Marketplace\RoadmapService;
use App\Services\Marketplace\StudentSkillGapService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class RoadmapController extends Controller
{
    public function show(Request $request, StudentSkillGapService $gap, RoadmapService $service)
    {
        Gate::authorize('viewAny', Roadmap::class);
        $student = $request->user();
        $context = $gap->context($student);
        $roadmap = $service->current($student, $context['career_path']['id'] ?? null);
        if ($roadmap) {
            Gate::authorize('view', $roadmap);
        }

        return response()->json(['data' => ['context' => $context, 'roadmap' => $roadmap ? new RoadmapResource($roadmap) : null]]);
    }

    public function generate(Request $request, RoadmapService $service, StudentSkillGapService $gap)
    {
        Gate::authorize('create', Roadmap::class);
        abort_if($request->except('locale') !== [], 422, 'Roadmap inputs are derived from your account.');
        $roadmap = $service->generate($request->user(), $request->validate(['locale' => ['sometimes', 'string', 'in:ar,en']])['locale'] ?? 'en');

        return response()->json(['data' => [
            'context' => $gap->context($request->user()->fresh()),
            'roadmap' => new RoadmapResource($roadmap),
        ]], 201);
    }
}
