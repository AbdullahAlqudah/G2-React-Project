<?php

namespace App\Services\Student;

use App\Enums\AiSessionStatus;
use App\Enums\AiSessionType;
use App\Models\AiSession;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\User;
use App\Services\Learning\InstructorContentAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Throwable;

class StudentStudyAssistant
{
    public function __construct(
        private readonly StudentAiClient $ai,
        private readonly InstructorContentAccess $access,
    ) {}

    private function context(User $student, int $courseId, int $lessonId): array
    {
        $course = Course::query()->findOrFail($courseId);
        abort_unless($this->access->eligibleEnrollment($student, $course), 403);
        $lesson = Lesson::query()->whereHas('section', fn (Builder $section) => $section->where('course_id', $course->id))
            ->findOrFail($lessonId);
        return [$course, $lesson];
    }

    private function sessions(User $student, int $course, int $lesson): Builder
    {
        return AiSession::query()->where('user_id', $student->id)->where('course_id', $course)
            ->where('lesson_id', $lesson)->where('type', AiSessionType::StudyChat->value)
            ->where('input->version', 1);
    }

    private function turn(AiSession $session): array
    {
        return [
            'id' => $session->id, 'action' => $session->input['action'],
            'message' => $session->input['message'], 'answer' => $session->result['answer'],
            'suggestions' => $session->result['suggestions'], 'created_at' => $session->created_at?->toISOString(),
        ];
    }

    public function history(User $student, int $course, int $lesson, int $page): array
    {
        $this->context($student, $course, $lesson);
        $rows = $this->sessions($student, $course, $lesson)->where('status', AiSessionStatus::Completed->value)
            ->orderByDesc('id')->paginate(20, ['*'], 'page', $page);
        return [
            'data' => $rows->getCollection()->reverse()->map(fn (AiSession $session) => $this->turn($session))->values(),
            'meta' => ['current_page' => $rows->currentPage(), 'last_page' => $rows->lastPage(), 'total' => $rows->total()],
            'available' => $this->ai->available(),
        ];
    }

    public function send(User $student, int $course, int $lesson, array $input): array
    {
        // Reserve one turn under a short database lock. Never hold a lock
        // during the provider request. UUID deduplicates browser retries.
        $reservation = DB::transaction(function () use ($student, $course, $lesson, $input): array {
            $current = User::query()->lockForUpdate()->findOrFail($student->id);
            [$courseModel, $lessonModel] = $this->context($current, $course, $lesson);
            $sessions = $this->sessions($current, $course, $lesson);
            $previous = (clone $sessions)->where('input->request_id', $input['request_id'])->first();
            if ($previous) {
                abort_unless($previous->input['action'] === $input['action']
                    && $previous->input['message'] === $input['message'], 409, 'Request ID already used.');
                if ($previous->status === AiSessionStatus::Completed) {
                    return ['completed' => $this->turn($previous)];
                }
                abort(409, 'This request was already received. Refresh history or retry with a new request.');
            }
            abort_unless($this->ai->available(), 503, 'Study assistant is not configured.');
            abort_if((clone $sessions)->where('status', AiSessionStatus::InProgress->value)
                ->where('created_at', '>=', now()->subMinutes(3))->exists(), 409, 'A study request is already processing.');
            (clone $sessions)->where('status', AiSessionStatus::InProgress->value)
                ->where('created_at', '<', now()->subMinutes(3))->update(['status' => AiSessionStatus::Failed->value]);

            $history = (clone $sessions)->where('status', AiSessionStatus::Completed->value)->latest('id')->limit(6)->get()
                ->reverse()->map(fn (AiSession $row) => [
                    'action' => $row->input['action'], 'message' => mb_substr($row->input['message'], 0, 1000),
                    'answer' => mb_substr($row->result['answer'], 0, 1200),
                ])->values()->all();
            $plain = html_entity_decode(strip_tags((string) $lessonModel->content), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $session = AiSession::create([
                'user_id' => $current->id, 'course_id' => $course, 'lesson_id' => $lesson,
                'type' => AiSessionType::StudyChat->value, 'status' => AiSessionStatus::InProgress->value,
                'input' => ['version' => 1, ...$input],
            ]);

            return ['id' => $session->id, 'context' => [
                'course_title' => mb_substr($courseModel->title, 0, 250),
                'lesson_title' => mb_substr($lessonModel->title, 0, 250),
                'lesson_text' => mb_substr($plain, 0, 18000), 'lesson_text_truncated' => mb_strlen($plain) > 18000,
                'history' => $history, 'action' => $input['action'], 'message' => $input['message'],
            ]];
        }, 3);
        if (isset($reservation['completed'])) {
            return $reservation['completed'];
        }
        try {
            $result = $this->ai->chat($reservation['context']);
        } catch (Throwable) {
            // Don't log provider secrets, raw prompts or provider error bodies.
            $this->sessions($student, $course, $lesson)->whereKey($reservation['id'])
                ->where('status', AiSessionStatus::InProgress->value)->update(['status' => AiSessionStatus::Failed->value]);
            abort(502, 'Study assistant could not respond. Please retry.');
        }
        return DB::transaction(function () use ($student, $course, $lesson, $reservation, $result): array {
            $current = User::query()->lockForUpdate()->findOrFail($student->id);
            $this->context($current, $course, $lesson);
            $session = $this->sessions($current, $course, $lesson)->lockForUpdate()->find($reservation['id']);
            // Clear-history or an expired reservation must not be resurrected.
            abort_unless($session && $session->status === AiSessionStatus::InProgress, 409, 'Conversation changed. Reload history.');
            $session->update(['result' => $result, 'status' => AiSessionStatus::Completed->value]);
            return $this->turn($session);
        }, 3);
    }

    public function clear(User $student, int $course, int $lesson): array
    {
        return DB::transaction(function () use ($student, $course, $lesson): array {
            $current = User::query()->lockForUpdate()->findOrFail($student->id);
            $this->context($current, $course, $lesson);
            $this->sessions($current, $course, $lesson)->delete();
            return ['cleared' => true];
        }, 3);
    }
}
