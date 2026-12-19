<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\Student\SavePlacementAnswerRequest;
use App\Models\Quiz;
use App\Services\Student\CourseQuizAssessment;
use Illuminate\Http\Request;

class CourseQuizController extends Controller
{
    public function __construct(private readonly CourseQuizAssessment $assessment) {}

    private function filters(Request $request): array
    {
        $data = $request->validate([
            'course_id' => ['nullable', 'integer', 'min:1'],
            'page' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ]);
        return [isset($data['course_id']) ? (int) $data['course_id'] : null, (int) ($data['page'] ?? 1)];
    }

    public function index(Request $request)
    {
        [$courseId, $page] = $this->filters($request);
        return response()->json($this->assessment->listing($request->user(), $courseId, $page), 200, ['Cache-Control' => 'private, no-store']);
    }

    public function history(Request $request)
    {
        [$courseId, $page] = $this->filters($request);
        return response()->json($this->assessment->history($request->user(), $courseId, $page), 200, ['Cache-Control' => 'private, no-store']);
    }

    public function start(Request $request, Quiz $quiz)
    {
        return $this->response($this->assessment->start($request->user(), $quiz));
    }

    public function show(Request $request, int $attempt)
    {
        return $this->response($this->assessment->show($request->user(), $attempt));
    }

    public function save(SavePlacementAnswerRequest $request, int $attempt)
    {
        $data = $request->validated();
        return $this->response($this->assessment->save($request->user(), $attempt, (int) $data['question_id'], $data['answer']));
    }

    public function submit(Request $request, int $attempt)
    {
        return $this->response($this->assessment->submit($request->user(), $attempt));
    }

    private function response(array $data)
    {
        return response()->json(['data' => $data], 200, ['Cache-Control' => 'private, no-store']);
    }
}
