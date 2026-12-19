<?php

namespace App\Http\Controllers\Api\Instructor;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\Instructor\CourseResource;
use App\Http\Resources\Instructor\LessonResource;
use App\Models\CareerPath;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\Quiz;
use App\Models\Section;
use App\Services\Instructor\LessonMaterials;
use App\Services\Learning\InstructorContentAccess;
use App\Services\Learning\PublishedQuizContent;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;

class InstructorContentController extends Controller
{
    public function requestApproval(Course $course): CourseResource
{
    Gate::authorize('manage', $course);

    return $this->resource(
        $this->courses->requestApproval($course)
    );
}
    public function __construct(private readonly InstructorContentAccess $access) {}

    public function catalog(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'category_id' => ['nullable', 'integer'],
            'skill_id' => ['nullable', 'integer'],
        ]);

        return CourseResource::collection($this->access->catalog()->with(['category:id,name', 'skills:id,name', 'instructor:id,name'])
            ->when($filters['search'] ?? null, fn ($query, $term) => $query->where('title', 'like', "%{$term}%"))
            ->when($filters['category_id'] ?? null, fn ($query, $id) => $query->where('category_id', $id))
            ->when($filters['skill_id'] ?? null, fn ($query, $id) => $query->whereHas('skills', fn ($skills) => $skills->whereKey($id)))
            ->latest('id')->paginate(20)->withQueryString());
    }

    public function preview(Course $course)
    {
        abort_unless($this->access->canPreview(auth('sanctum')->user(), $course), 404);

        return [
            'data' => new CourseResource($course->load(['category:id,name', 'skills:id,name', 'instructor:id,name'])),
            'sections' => $this->curriculum($course),
        ];
    }

    public function learning(Request $request, Course $course)
    {
        $enrollment = $this->access->eligibleEnrollment($request->user(), $course);
        abort_unless($enrollment, 403);

        return [
            'data' => new CourseResource($course),
            // DEV 5 uses the current student's enrollment for Course Player resume and progress.
            'enrollment' => $enrollment->only(['id', 'status', 'last_lesson_id', 'completed_at']),
            'sections' => $this->curriculum($course),
            'quizzes' => $course->quizzes()->where('is_published', true)->orderBy('id')
                ->get(['id', 'title', 'course_id', 'lesson_id', 'duration_minutes', 'passing_grade']),
        ];
    }

    public function previewLesson(Course $course, Lesson $lesson)
    {
        abort_unless($lesson->section->course_id === $course->id && $lesson->is_preview
            && $this->access->catalog()->whereKey($course->id)->exists(), 404);

        return ['data' => $lesson->only(['id', 'section_id', 'title', 'content', 'duration_seconds', 'is_preview'])];
    }

    public function lesson(Request $request, Course $course, Lesson $lesson)
    {
        abort_unless($lesson->section->course_id === $course->id, 404);
        abort_unless($this->access->enrolled($request->user(), $course), 403);

        return new LessonResource($lesson);
    }

    public function quiz(Request $request, Quiz $quiz, PublishedQuizContent $content)
    {
        // Read-only content. DEV 5's attempt endpoint persists snapshotForAttempt() before returning questions.
        $content->authorizeStudent($request->user(), $quiz);

        $snapshot = $content->snapshot($quiz);

        return ['data' => [
            ...$quiz->only(['id', 'title', 'instructions', 'type', 'course_id', 'lesson_id', 'career_path_id',
                'duration_minutes', 'passing_grade']),
            'total_marks' => round(collect($snapshot)->sum('marks'), 2),
            'questions' => $content->forStudent($snapshot),
        ]];
    }

    public function placement(Request $request, CareerPath $careerPath)
    {
        abort_unless($request->user()->role === UserRole::Student, 403);

        return ['data' => Quiz::query()->placement()->where('career_path_id', $careerPath->id)->where('is_published', true)
            ->whereHas('creator', $this->access->approvedInstructor(...))->orderBy('id')
            ->get(['id', 'title', 'career_path_id', 'duration_minutes'])];
    }

    public function thumbnail(Course $course)
    {
        $user = auth('sanctum')->user();
        abort_unless($this->access->canPreview($user, $course) || $this->access->enrolled($user, $course), 404);

        return $this->file($course->thumbnail, 'instructor/thumbnails/', 'course-thumbnail', true);
    }

    public function asset(Lesson $lesson, string $asset)
    {
        $user = auth('sanctum')->user();
        $course = $lesson->section->course;
        abort_unless($course, 404);
        abort_unless(($user && Gate::forUser($user)->allows('manage', $course)) || $this->access->enrolled($user, $course), 403);

        if ($asset === 'video') {
            return $this->file($lesson->video_path, LessonMaterials::DIRECTORY, 'lesson-video', true);
        }

        $material = collect($lesson->materials ?? [])->firstWhere('id', $asset);
        abort_unless($material, 404);

        return $this->file($material['path'] ?? null, LessonMaterials::DIRECTORY,
            $material['name'] ?? 'learning-material', ($material['kind'] ?? '') === 'pdf');
    }

    private function curriculum(Course $course)
    {
        return $course->sections()->with(['lessons' => fn ($query) => $query
            ->orderBy('position')->orderBy('id')->select(['id', 'section_id', 'title', 'position', 'duration_seconds', 'is_preview'])])
            ->orderBy('position')->orderBy('id')->get()->map(fn (Section $section) => [
                ...$section->only(['id', 'title', 'position']),
                'lessons' => $section->lessons,
            ]);
    }

    private function file(?string $path, string $prefix, string $name, bool $inline)
    {
        abort_unless($path && preg_match('~^'.preg_quote($prefix, '~').'[A-Za-z0-9_-]+\.[A-Za-z0-9]+$~D', $path), 404);
        $disk = Storage::disk('local');
        abort_unless($disk->exists($path), 404);

        $response = response()->file($disk->path($path), [
            'Content-Type' => $disk->mimeType($path) ?: 'application/octet-stream',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ])->setPrivate();
        $name = str_replace(['/', '\\', '%'], '_', $name);
        $response->setContentDisposition($inline ? ResponseHeaderBag::DISPOSITION_INLINE : ResponseHeaderBag::DISPOSITION_ATTACHMENT,
            $name, 'learning-file.'.pathinfo($path, PATHINFO_EXTENSION));

        return $response;
    }
}
