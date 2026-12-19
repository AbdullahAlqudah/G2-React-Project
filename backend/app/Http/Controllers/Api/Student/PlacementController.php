<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\Student\SavePlacementAnswerRequest;
use App\Models\Quiz;
use App\Services\Student\PlacementAssessment;
use Illuminate\Http\Request;

class PlacementController extends Controller
{
    public function __construct(private readonly PlacementAssessment $assessment) {}

    public function overview(Request $request)
    {
        $data = $request->validate(['career_path_id' => ['nullable', 'integer', 'exists:career_paths,id']]);
        return $this->response($this->assessment->overview($request->user(), isset($data['career_path_id']) ? (int) $data['career_path_id'] : null));
    }

    public function history(Request $request)
    {
        $data = $request->validate(['page' => ['nullable', 'integer', 'min:1', 'max:100000']]);
        return response()->json($this->assessment->history($request->user(), (int) ($data['page'] ?? 1)), 200,
            ['Cache-Control' => 'private, no-store']);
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
