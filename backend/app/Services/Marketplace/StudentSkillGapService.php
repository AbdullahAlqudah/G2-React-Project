<?php

namespace App\Services\Marketplace;

use App\Enums\QuizAttemptStatus;
use App\Models\CareerPath;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class StudentSkillGapService
{
    private const REQUIRED = ['beginner' => 60, 'intermediate' => 75, 'advanced' => 90];

    public function context(User $student): array
    {
        $path = $student->careerPath()->with('skills')->first();
        if (! $path) {
            return ['career_path' => null, 'assessment' => 'not_assessed', 'student_level' => null, 'skills' => []];
        }

        // Only the latest graded placement attempt for this student's current goal.
        // Course quiz scores and other students' results are never used.
        $attempt = $student->quizAttempts()->where('status', QuizAttemptStatus::Graded)
            ->whereNotNull('submitted_at')->whereHas('quiz', fn (Builder $quizzes) => $quizzes->placement()->where('career_path_id', $path->id))
            ->orderByDesc('submitted_at')->orderByDesc('id')->first();
        $scores = $attempt?->skill_scores ?? [];
        if (! is_array($scores) || array_is_list($scores)) {
            $scores = [];
        }
        $skills = $path->skills->sortBy('name')->values()->map(function ($skill) use ($scores) {
            // Existing seed schema uses skill name => percentage; IDs are also accepted.
            $raw = $scores[(string) $skill->id] ?? $scores[$skill->name] ?? null;
            $score = is_numeric($raw) && is_finite((float) $raw) && $raw >= 0 && $raw <= 100 ? round((float) $raw, 2) : null;
            $required = $skill->pivot->required_level;

            return [
                'id' => $skill->id, 'name' => $skill->name, 'required_level' => $required,
                'score' => $score, 'status' => $score === null ? 'unassessed' : ($score >= self::REQUIRED[$required] ? 'met' : 'missing'),
            ];
        });
        $known = $skills->whereNotNull('score');
        $average = $known->avg('score');

        return [
            'career_path' => $path->only(['id', 'title']),
            'assessment' => $known->isEmpty() ? 'not_assessed' : ($known->count() === $skills->count() ? 'assessed' : 'partial'),
            'student_level' => $average === null ? null : ($average >= 90 ? 'advanced' : ($average >= 75 ? 'intermediate' : 'beginner')),
            'skills' => $skills->all(),
        ];
    }

    public function paths(): array
    {
        return CareerPath::query()->orderBy('title')->orderBy('id')->get(['id', 'title'])->all();
    }
}
