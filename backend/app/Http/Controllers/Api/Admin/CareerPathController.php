<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AssignSkillRequest;
use App\Models\CareerPath;
use App\Models\Skill;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CareerPathController extends Controller
{
    // Retrieve career paths with their required skills.
    public function index(Request $request)
    {
        $query = CareerPath::query()
            ->with('skills')
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = trim($request->string('search')->toString());

                $query->where('title', 'like', '%' . $search . '%');
            })
            ->orderBy('title');

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $results = $query->paginate($perPage);

        return response()->json([
            'data' => $results->items(),
            'meta' => [
                'current_page' => $results->currentPage(),
                'last_page' => $results->lastPage(),
                'per_page' => $results->perPage(),
                'total' => $results->total(),
            ],
        ]);
    }

    // Create a career path.
    public function store(Request $request)
    {
        $data = $request->validate([
            'title' => [
                'required',
                'string',
                'max:255',
                'unique:career_paths,title',
            ],
            'description' => ['nullable', 'string'],
        ]);

        $careerPath = CareerPath::create($data);

        return response()->json([
            'data' => $careerPath->load('skills'),
        ], 201);
    }

    // Retrieve career path details.
    public function show(CareerPath $careerPath)
    {
        return response()->json([
            'data' => $careerPath->load('skills'),
        ]);
    }

    // Update a career path.
    public function update(
        Request $request,
        CareerPath $careerPath
    ) {
        $data = $request->validate([
            'title' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::unique('career_paths', 'title')
                    ->ignore($careerPath->id),
            ],
            'description' => [
                'sometimes',
                'nullable',
                'string',
            ],
        ]);

        $careerPath->update($data);

        return response()->json([
            'data' => $careerPath->refresh()->load('skills'),
        ]);
    }

    // Delete an unused career path.
    public function destroy(CareerPath $careerPath)
    {
        DB::transaction(function () use ($careerPath) {

            $careerPath = CareerPath::query()
                ->lockForUpdate()
                ->findOrFail($careerPath->id);

            $hasUsers = DB::table('users')
                ->where('career_path_id', $careerPath->id)
                ->exists();

            $hasRoadmaps = DB::table('roadmaps')
                ->where('career_path_id', $careerPath->id)
                ->exists();

            $hasQuizzes = DB::table('quizzes')
                ->where('career_path_id', $careerPath->id)
                ->exists();

            $hasAiSessions = DB::table('ai_sessions')
                ->where('career_path_id', $careerPath->id)
                ->exists();

            abort_if(
                $hasUsers ||
                $hasRoadmaps ||
                $hasQuizzes ||
                $hasAiSessions,
                409,
                'Cannot delete a career path that is currently in use.'
            );

            $careerPath->skills()->detach();

            $careerPath->delete();
        });

        return response()->json([
            'message' => 'Career path deleted successfully.',
        ]);
    }

    // Assign a skill or update its required level.
    public function assignSkill(
        AssignSkillRequest $request,
        CareerPath $careerPath
    ) {
        $data = $request->validated();

        DB::transaction(function () use ($careerPath, $data) {

            $path = CareerPath::query()
                ->lockForUpdate()
                ->findOrFail($careerPath->id);

            $path->skills()->syncWithoutDetaching([
                $data['skill_id'] => [
                    'required_level' => $data['required_level'],
                ],
            ]);
        });

        return response()->json([
            'data' => $careerPath->load('skills'),
        ]);
    }

    // Remove a skill from the career path.
    public function removeSkill(
        CareerPath $careerPath,
        Skill $skill
    ) {
        DB::transaction(function () use ($careerPath, $skill) {

            $path = CareerPath::query()
                ->lockForUpdate()
                ->findOrFail($careerPath->id);

            $path->skills()->detach($skill->id);
        });

        return response()->json([
            'data' => $careerPath->load('skills'),
        ]);
    }
}