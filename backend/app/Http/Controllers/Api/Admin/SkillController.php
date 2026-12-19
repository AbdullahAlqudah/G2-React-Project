<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Skill;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SkillController extends Controller
{
    // Retrieve all skills.
    public function index(Request $request)
    {
        $query = Skill::query()
            
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = trim($request->string('search')->toString());

                $query->where('name', 'like', '%' . $search . '%');
            })
            ->orderBy('name');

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

    // Create a skill.
    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => [
                'required',
                'string',
                'max:255',
                'unique:skills,name',
            ],
            'description' => ['nullable', 'string'],
        ]);

        return response()->json([
            'data' => Skill::create($data),
        ], 201);
    }

    // Retrieve skill details.
    public function show(Skill $skill)
    {
        return response()->json([
            'data' => $skill,
        ]);
    }

    // Update a skill.
    public function update(
        Request $request,
        Skill $skill
    ) {
        $data = $request->validate([
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::unique('skills', 'name')
                    ->ignore($skill->id),
            ],
            'description' => [
                'sometimes',
                'nullable',
                'string',
            ],
        ]);

        $skill->update($data);

        return response()->json([
            'data' => $skill->refresh(),
        ]);
    }

    // Delete a skill only when it is not in use.
    public function destroy(Skill $skill)
    {
        DB::transaction(function () use ($skill) {

            $skill = Skill::query()
                ->lockForUpdate()
                ->findOrFail($skill->id);

            $usedByCourses = DB::table('course_skill')
                ->where('skill_id', $skill->id)
                ->exists();

            $usedByCareerPaths = DB::table('career_path_skill')
                ->where('skill_id', $skill->id)
                ->exists();

            $usedByQuestions = DB::table('questions')
                ->where('skill_id', $skill->id)
                ->exists();

            abort_if(
                $usedByCourses ||
                $usedByCareerPaths ||
                $usedByQuestions,
                409,
                'Cannot delete a skill that is currently in use.'
            );

            $skill->delete();
        });

        return response()->json([
            'message' => 'Skill deleted successfully.',
        ]);
    }
}