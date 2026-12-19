<?php

namespace App\Services\Student;

use App\Enums\EnrollmentStatus;
use App\Enums\QuizAttemptStatus;
use App\Enums\QuizType;
use App\Enums\RoadmapStatus;
use App\Models\QuizAttempt;
use App\Models\Roadmap;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use App\Enums\AiSessionType;
use App\Enums\AiSessionStatus;
use App\Models\AiSession;
class StudentCareerProgress
{
    private const STATUSES = ['pending', 'in_progress', 'completed'];

    public function __construct(private readonly StudentOverview $overview) {}

    private function roadmaps(User $student): Builder
    {
        return Roadmap::query()->where('user_id', $student->id)->where('status', '!=', RoadmapStatus::Archived->value);
    }

    private function stepKey(array $step): string
    {
        unset($step['status']);
        return hash('sha256', json_encode($step, JSON_THROW_ON_ERROR));
    }

    private function describe(Roadmap $roadmap, User $student): array
    {
        $raw = $roadmap->steps;
        $steps = [];
        $supported = is_array($raw) && array_is_list($raw);
        $statuses = [];
        if ($supported) {
            $courseIds = collect($raw)->filter(fn ($step) => is_array($step) && isset($step['course_id'])
                && filter_var($step['course_id'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) !== false)
                ->pluck('course_id')->unique()->values()->all();
            $statuses = $this->overview->eligible($student)->whereIn('course_id', $courseIds)
                ->get(['course_id', 'status', 'completed_at'])->keyBy('course_id');
            foreach ($raw as $index => $step) {
                if (! is_array($step) || ! is_string($step['title'] ?? null) || trim($step['title']) === ''
                    || ! in_array($step['status'] ?? 'pending', self::STATUSES, true)
                    || (isset($step['course_id']) && filter_var($step['course_id'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) === false)) {
                    $supported = false;
                    break;
                }
                $courseId = isset($step['course_id']) ? (int) $step['course_id'] : null;
                $enrollment = $courseId !== null ? $statuses->get($courseId) : null;
                $status = $courseId === null ? ($step['status'] ?? 'pending')
                    : ($enrollment ? ($enrollment->status === EnrollmentStatus::Completed && $enrollment->completed_at
                        ? 'completed' : 'in_progress') : 'pending');
                $steps[] = [
                    'index' => $index, 'key' => $this->stepKey($step), 'title' => $step['title'],
                    'description' => is_string($step['description'] ?? null) ? $step['description'] : null,
                    'course_id' => $courseId, 'can_open_course' => $enrollment !== null,
                    'status' => $status, 'can_update' => $courseId === null,
                ];
            }
        }
        if (! $supported) {
            $steps = [];
        }
        $total = count($steps);
        $done = count(array_filter($steps, fn (array $step) => $step['status'] === 'completed'));
        return [
            'id' => $roadmap->id, 'title' => $roadmap->title, 'career_path_id' => $roadmap->career_path_id,
            'stored_status' => $roadmap->status->value,
            'status' => $supported && $total > 0 && $done === $total ? 'completed' : 'active',
            'supported' => $supported, 'steps' => $steps, 'steps_total' => $total, 'steps_completed' => $done,
            'percentage' => $supported && $total > 0 ? round($done / $total * 100, 1) : null,
        ];
    }

    public function list(User $student): array
    {
        $page = $this->roadmaps($student)->orderByDesc('id')->paginate(10);
        return [
            'data' => $page->getCollection()->map(fn (Roadmap $roadmap) => $this->describe($roadmap, $student))->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ];
    }

    public function update(User $student, int $id, int $index, array $data): array
    {
        return DB::transaction(function () use ($student, $id, $index, $data): array {
            $roadmap = $this->roadmaps($student)->lockForUpdate()->findOrFail($id);
            $view = $this->describe($roadmap, $student);
            $step = $view['steps'][$index] ?? null;
            abort_unless($view['supported'] && $step, 422, 'Unsupported or missing roadmap step.');
            abort_unless(hash_equals($step['key'], $data['step_key']) && $step['status'] === $data['expected_status'],
                409, 'The roadmap step changed. Reload before editing.');
            if (! $step['can_update']) {
                throw ValidationException::withMessages(['status' => 'Course-linked steps are determined by actual enrollment progress.']);
            }
            $raw = $roadmap->steps;
            $raw[$index]['status'] = $data['status'];
            $roadmap->steps = $raw;
            $view = $this->describe($roadmap, $student);
            $roadmap->status = $view['status'];
            $roadmap->save();
            return $this->describe($roadmap, $student);
        }, 3);
    }

   public function readiness(User $student): array
{
    $path = $student->careerPath()->first();

    $required = $path
        ? $path->skills()->orderBy('skills.id')->get()
        : collect();

    $evidence = [];

    // 1. Placement Test Results
    if ($required->isNotEmpty()) {
        $ids = $required->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $attempts = QuizAttempt::query()
            ->where('user_id', $student->id)
            ->where('status', QuizAttemptStatus::Graded->value)
            ->whereNotNull('score')
            ->where('total_marks', '>', 0)
            ->whereNotNull('submitted_at')
            ->whereHas('quiz', fn (Builder $quiz) =>
                $quiz->where('type', QuizType::Placement->value)
                    ->where('career_path_id', $path->id)
            )
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->cursor();

        foreach ($attempts as $attempt) {
            $meta = $attempt->question_snapshot[0]['_attempt'] ?? null;

            if (
                ! is_array($meta)
                || ($meta['type'] ?? null) !== 'placement'
                || ($meta['version'] ?? null) !== 1
                || (int) ($meta['career_path_id'] ?? 0) !== (int) $path->id
            ) {
                continue;
            }

            foreach (($attempt->skill_scores ?? []) as $row) {
                if (
                    ! is_array($row)
                    || ($row['evidence_status'] ?? null) !== 'assessed'
                    || ! is_numeric($row['percentage'] ?? null)
                    || $row['percentage'] < 0
                    || $row['percentage'] > 100
                ) {
                    continue;
                }

                $skill = (int) ($row['skill_id'] ?? 0);

                if (
                    in_array($skill, $ids, true)
                    && ! isset($evidence[$skill])
                ) {
                    $evidence[$skill] = [
                        'percentage' => (float) $row['percentage'],
                        'attempt_id' => $attempt->id,
                        'assessed_at' => $attempt->submitted_at->toISOString(),
                    ];
                }
            }

            if (count($evidence) === count($ids)) {
                break;
            }
        }
    }

    // 2. Required Skills
    $skills = $required->map(fn ($skill) => [
        'skill_id' => $skill->id,
        'name' => $skill->name,
        'required_level' => $skill->pivot->required_level,
        'evidence_status' => isset($evidence[$skill->id])
            ? 'assessed'
            : 'unverified',
        'percentage' => $evidence[$skill->id]['percentage'] ?? null,
        'attempt_id' => $evidence[$skill->id]['attempt_id'] ?? null,
        'assessed_at' => $evidence[$skill->id]['assessed_at'] ?? null,
    ])->values();

    // 3. Learning Roadmap Progress
    $roadmap = $path
        ? $this->roadmaps($student)
            ->where('career_path_id', $path->id)
            ->latest('id')
            ->first()
        : null;

    $progress = $roadmap
        ? $this->describe($roadmap, $student)['percentage']
        : null;

    $skillScore = $evidence
        ? array_sum(array_column($evidence, 'percentage')) / count($evidence)
        : null;

    // 4. AI Mock Interview Results
    $interview = $path
        ? AiSession::query()
            ->where('user_id', $student->id)
            ->where('career_path_id', $path->id)
            ->where('type', AiSessionType::MockInterview->value)
            ->where('status', AiSessionStatus::Completed->value)
            ->latest('updated_at')
            ->latest('id')
            ->first()
        : null;

    $interviewScore = $interview?->result['evaluation']['final_score'] ?? null;

    $interviewScore = is_numeric($interviewScore)
        && $interviewScore >= 0
        && $interviewScore <= 100
            ? (float) $interviewScore
            : null;

    // 5. Career Readiness Calculation
    $weightedScore = 0;
    $totalWeight = 0;

    // Placement Test: 50%
    if ($skillScore !== null) {
        $weightedScore += $skillScore * 50;
        $totalWeight += 50;
    }

    // Learning Roadmap: 30%
    if ($progress !== null) {
        $weightedScore += $progress * 30;
        $totalWeight += 30;
    }

    // AI Mock Interview: 20%
    if ($interviewScore !== null) {
        $weightedScore += $interviewScore * 20;
        $totalWeight += 20;
    }

    // Missing results are not counted as zero.
    // Placement evidence is required for readiness.
    $estimate = $skillScore !== null && $totalWeight > 0
        ? $weightedScore / $totalWeight
        : null;

    // 6. Return Results
    return [
        'career_path_id' => $path?->id,
        'career_path_title' => $path?->title,

        'score' => $estimate === null
            ? null
            : round($estimate, 1),

        'provisional' => true,

        'assessment_score' => $skillScore === null
            ? null
            : round($skillScore, 1),

        'roadmap_progress' => $progress,
        'roadmap_id' => $roadmap?->id,

        'interview_score' => $interviewScore,

        'interview_status' => $interviewScore !== null
            ? 'completed'
            : 'not_assessed',

        'assessed_skills' => count($evidence),
        'required_skills' => $required->count(),

        'coverage_percentage' => $required->isEmpty()
            ? null
            : round(count($evidence) / $required->count() * 100, 1),

        'skills' => $skills,
    ];
}
}
