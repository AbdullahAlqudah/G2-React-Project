<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\Student\UpdateRoadmapStepRequest;
use App\Models\Course;
use App\Services\Student\StudentCareerProgress;
use App\Services\Student\StudentCourseCompletion;
use Illuminate\Http\Request;

class StudentProgressController extends Controller
{
    public function __construct(
        private readonly StudentCourseCompletion $completion,
        private readonly StudentCareerProgress $career,
    ) {}

    private function response(array $data, bool $collection = false)
    {
        return response()->json($collection ? $data : ['data' => $data], 200, ['Cache-Control' => 'private, no-store']);
    }

    public function completion(Request $request, Course $course)
    {
        return $this->response($this->completion->show($request->user(), $course));
    }

    public function complete(Request $request, Course $course)
    {
        return $this->response($this->completion->complete($request->user(), $course));
    }

    public function issue(Request $request, Course $course)
    {
        return $this->response($this->completion->issue($request->user(), $course));
    }

    public function certificates(Request $request)
    {
        $request->validate(['page' => 'sometimes|integer|min:1|max:10000']);
        return $this->response($this->completion->certificates($request->user()), true);
    }

    public function certificate(Request $request, string $code)
    {
        return $this->response($this->completion->findCertificate($request->user(), $code));
    }

    public function progress(Request $request)
    {
        return $this->response($this->career->readiness($request->user()));
    }

    public function roadmaps(Request $request)
    {
        $request->validate(['page' => 'sometimes|integer|min:1|max:10000']);
        return $this->response($this->career->list($request->user()), true);
    }

    public function updateStep(UpdateRoadmapStepRequest $request, int $roadmap, int $index)
    {
        return $this->response($this->career->update($request->user(), $roadmap, $index, $request->validated()));
    }
}
