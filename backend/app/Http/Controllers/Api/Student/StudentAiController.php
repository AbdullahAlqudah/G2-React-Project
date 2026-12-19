<?php

namespace App\Http\Controllers\Api\Student;

use App\Enums\QuizType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Student\StudyMessageRequest;
use App\Services\Student\StudentAiGrading;
use App\Services\Student\StudentStudyAssistant;
use Illuminate\Http\Request;

class StudentAiController extends Controller
{
    public function __construct(
        private readonly StudentStudyAssistant $study,
        private readonly StudentAiGrading $grading,
    ) {}

    private function response(array $data, bool $collection = false)
    {
        return response()->json($collection ? $data : ['data' => $data], 200, ['Cache-Control' => 'private, no-store']);
    }

    public function history(Request $request, int $course, int $lesson)
    {
        $validated = $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        return $this->response($this->study->history($request->user(), $course, $lesson, (int) ($validated['page'] ?? 1)), true);
    }

    public function send(StudyMessageRequest $request, int $course, int $lesson)
    {
        $data = $request->validated();
        $data['message'] = $data['message'] ?? '';
        return $this->response($this->study->send($request->user(), $course, $lesson, $data));
    }

    public function clear(Request $request, int $course, int $lesson)
    {
        return $this->response($this->study->clear($request->user(), $course, $lesson));
    }

    public function gradeCourse(Request $request, int $attempt)
    {
        $request->validate(['score' => ['prohibited'], 'answers' => ['prohibited'], 'evaluation' => ['prohibited']]);
        return $this->response($this->grading->grade($request->user(), $attempt, QuizType::Course));
    }

    public function gradePlacement(Request $request, int $attempt)
    {
        $request->validate(['score' => ['prohibited'], 'answers' => ['prohibited'], 'evaluation' => ['prohibited']]);
        return $this->response($this->grading->grade($request->user(), $attempt, QuizType::Placement));
    }
}
