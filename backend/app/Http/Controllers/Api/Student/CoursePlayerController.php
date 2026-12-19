<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\Student\UpdateLessonProgressRequest;
use App\Models\Course;
use App\Models\Lesson;
use App\Services\Student\StudentCoursePlayer;
use Illuminate\Http\Request;

class CoursePlayerController extends Controller
{
    public function __construct(private readonly StudentCoursePlayer $player) {}

    public function progress(Request $request, Course $course)
    {
        return response()->json(['data' => $this->player->progress($request->user(), $course)],
            200, ['Cache-Control' => 'private, no-store']);
    }

    public function update(UpdateLessonProgressRequest $request, Course $course, Lesson $lesson)
    {
        return response()->json(['data' => $this->player->update($request->user(), $course, $lesson, $request->validated())],
            200, ['Cache-Control' => 'private, no-store']);
    }
}
