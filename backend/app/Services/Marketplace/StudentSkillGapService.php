<?php

namespace App\Services\Marketplace;

use App\Enums\AiSessionStatus;
use App\Enums\AiSessionType;
use App\Enums\QuizAttemptStatus;
use App\Models\CareerPath;
use App\Models\User;
use App\Services\Student\StudentCareerProgress;
use Illuminate\Database\Eloquent\Builder;

class StudentSkillGapService
{
    private const REQUIRED = ['beginner' => 60, 'intermediate' => 75, 'advanced' => 90];

    // DEV 4 persists completed analysis sessions for a specific career goal.
    // Neither raw CV text nor identity data is used by the recommendation prompt.
    private function cvEvidence(User $student, CareerPath $path): array
    {
        if (! $student->cv_path) {
            return [];
        }
        $session = $student->aiSessions()->where('type', AiSessionType::SkillGap)
            ->where('status', AiSessionStatus::Completed)->where('career_path_id', $path->id)
            ->where('input->target_type', 'career_path')->latest('id')->first();
        $gap = $session?->result['skill_gap'] ?? null;
        if (! is_array($gap) || (int) ($gap['career_path_id'] ?? 0) !== (int) $path->id
            || ($gap['target_type'] ?? null) !== 'career_path') {
            return [];
        }

        $evidence = [];
        foreach (['missing_skills' => 'missing', 'matched_skills' => 'reported'] as $key => $value) {
            foreach ((array) ($gap[$key] ?? []) as $name) {
                if (is_string($name)) {
                    $evidence[mb_strtolower(trim($name))] = $value;
                }
            }
        }

        return $evidence;
    }

    public function context(User $student): array
    {
        $path = $student->careerPath()->with('skills')->first();
        if (! $path) {
            return ['career_path' => null, 'assessment' => 'not_assessed', 'student_level' => null, 'skills' => []];
        }

        // Match DEV 5's latest valid assessed evidence per skill. Retain support
        // for old name/ID score maps from development data, without treating
        // unverified structured rows as scores.
        $evidence = app(StudentCareerProgress::class)->placementEvidence($student, $path->id,
            $path->skills->pluck('id')->map(fn ($id) => (int) $id)->all());
        $cv = $this->cvEvidence($student, $path);
        $attempt = $student->quizAttempts()->where('status', QuizAttemptStatus::Graded)
            ->whereNotNull('submitted_at')->whereHas('quiz', fn (Builder $quizzes) => $quizzes->placement()->where('career_path_id', $path->id))
            ->orderByDesc('submitted_at')->orderByDesc('id')->first();
        $scores = $attempt?->skill_scores ?? [];
        if (! is_array($scores) || array_is_list($scores) || isset($attempt?->question_snapshot[0]['_attempt'])) {
            $scores = [];
        }
        $skills = $path->skills->sortBy('name')->values()->map(function ($skill) use ($scores, $evidence, $cv) {
            // Existing seed schema uses skill name => percentage; IDs are also accepted.
            $raw = $evidence[$skill->id]['percentage'] ?? $scores[(string) $skill->id] ?? $scores[$skill->name] ?? null;
            $score = is_numeric($raw) && is_finite((float) $raw) && $raw >= 0 && $raw <= 100 ? round((float) $raw, 2) : null;
            $required = $skill->pivot->required_level;

            return [
                'id' => $skill->id, 'name' => $skill->name, 'required_level' => $required,
                'score' => $score, 'status' => $score === null ? 'unassessed' : ($score >= self::REQUIRED[$required] ? 'met' : 'missing'),
                'cv_evidence' => $cv[mb_strtolower(trim($skill->name))] ?? null,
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
