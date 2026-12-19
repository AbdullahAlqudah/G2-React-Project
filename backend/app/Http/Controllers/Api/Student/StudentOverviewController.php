<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\Student\ListCoursesRequest;
use App\Http\Resources\Student\EnrolledCourseResource;
use App\Services\Student\StudentOverview;
use App\Services\Student\StudentCareerProgress;
use Illuminate\Http\Request;

class StudentOverviewController extends Controller
{
    public function __construct(private readonly StudentOverview $overview, private readonly StudentCareerProgress $career) {}

    public function dashboard(Request $request)
    {
        $data = $this->overview->dashboard($request->user());
        $readiness = $this->career->readiness($request->user());
        $data['roadmap_progress'] = $readiness['roadmap_progress'];
        $data['career_readiness_score'] = $readiness['score'];
        $data['career_readiness'] = $readiness;
        $data['continue_learning'] = EnrolledCourseResource::collection($data['continue_learning'])->resolve($request);

        return response()->json(['data' => $data], 200, ['Cache-Control' => 'private, no-store']);
    }

    public function courses(ListCoursesRequest $request)
    {
        return EnrolledCourseResource::collection($this->overview->courses($request->user(), $request->validated()))
            ->response()->header('Cache-Control', 'private, no-store');
    }
}
