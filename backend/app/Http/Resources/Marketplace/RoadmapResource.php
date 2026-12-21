<?php

namespace App\Http\Resources\Marketplace;

use App\Services\Marketplace\CourseCatalogService;
use App\Services\Student\StudentCareerProgress;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RoadmapResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $steps = collect($this->steps);
        $progress = app(StudentCareerProgress::class)->describe($this->resource, $request->user());
        $ids = $steps->flatMap(fn ($step) => $step['course_ids'] ?? [])->unique()->values();
        $courses = app(CourseCatalogService::class)->cardQuery()->whereIn('id', $ids)->get()->keyBy('id');

        return [
            'id' => $this->id,
            'career_path_id' => $this->career_path_id,
            'title' => $this->title,
            'status' => $progress['status'],
            'locale' => $this->aiSession?->input['locale'] ?? null,
            'assessment' => $this->aiSession?->input['assessment'] ?? 'not_assessed',
            'created_at' => $this->created_at?->toISOString(),
            'steps' => $steps->map(fn ($step, $index) => [
                'id' => $step['id'],
                'position' => $step['position'],
                'skill_id' => $step['skill_id'],
                'skill_name' => $step['skill_name'],
                'title' => $step['title'],
                'required_level' => $step['required_level'],
                'description' => $step['description'],
                'estimated_days' => $step['estimated_days'],
                'prerequisite_skill_ids' => $step['prerequisite_skill_ids'],
                'course_ids' => $step['course_ids'],
                'status' => $progress['steps'][$index]['status'] ?? $step['status'],
                'courses' => collect($step['course_ids'])->map(fn ($id) => [
                    'id' => $id,
                    'course' => $courses->has($id) ? new CourseCardResource($courses->get($id)) : null,
                ])->all(),
            ])->all(),
        ];
    }
}
