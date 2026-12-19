<?php

namespace App\Http\Controllers\Api\Instructor;

use App\Enums\CourseStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Instructor\SaveLessonRequest;
use App\Http\Resources\Instructor\LessonResource;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\Section;
use App\Services\Instructor\CourseService;
use App\Services\Instructor\LessonMaterials;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class CurriculumController extends Controller
{
    public function __construct(private readonly CourseService $courses, private readonly LessonMaterials $materials) {}

    public function index(Course $course)
    {
        Gate::authorize('manage', $course);

        return ['data' => $course->sections()
            ->with(['lessons' => fn ($query) => $query->orderBy('position')->orderBy('id')])
            ->orderBy('position')->orderBy('id')->get()->map(fn (Section $section) => [
                ...$section->only(['id', 'course_id', 'title', 'position']),
                'lessons' => LessonResource::collection($section->lessons),
            ])];
    }

    public function storeSection(Request $request, Course $course)
    {
        Gate::authorize('manage', $course);
        $data = $request->validate(['title' => ['required', 'string', 'max:255']]);
        $section = $this->courses->edit($course, fn (Course $locked) => $locked->sections()->create([
            ...$data,
            'position' => $this->nextPosition($locked->sections()),
        ]));

        return response()->json(['data' => $section], 201);
    }

    public function updateSection(Request $request, Course $course, Section $section)
    {
        Gate::authorize('manage', $course);
        $data = $request->validate(['title' => ['required', 'string', 'max:255']]);

        return ['data' => $this->courses->edit($course, function (Course $locked) use ($section, $data): Section {
            $section = $locked->sections()->findOrFail($section->id);
            $section->update($data);

            return $section;
        })];
    }

    public function destroySection(Course $course, Section $section)
    {
        Gate::authorize('manage', $course);
        $paths = $this->courses->edit($course, function (Course $locked) use ($section): array {
            $section = $locked->sections()->findOrFail($section->id);
            $lessons = $section->lessons()->get();
            $this->ensureDeletable($locked, $section->lessons()->pluck('id')->all());
            $section->delete();

            return $lessons->flatMap(fn (Lesson $lesson) => $this->materials->paths($lesson))->all();
        });
        $this->materials->deleteFiles($paths);

        return response()->noContent();
    }

    public function lessons(Course $course, Section $section)
    {
        Gate::authorize('manage', $course);
        abort_unless($section->course_id === $course->id, 404);

        return LessonResource::collection($section->lessons()->orderBy('position')->orderBy('id')->get());
    }

    public function showLesson(Course $course, Section $section, Lesson $lesson)
    {
        $this->authorizeLesson($course, $section, $lesson);

        return new LessonResource($lesson);
    }

    public function storeLesson(SaveLessonRequest $request, Course $course, Section $section)
    {
        Gate::authorize('manage', $course);
        $data = Arr::except($request->validated(), ['section_id']);
        $lesson = $this->courses->edit($course, function (Course $locked) use ($section, $data): Lesson {
            $section = $locked->sections()->findOrFail($section->id);

            return $section->lessons()->create([...$data, 'position' => $this->nextPosition($section->lessons())]);
        });

        return (new LessonResource($lesson->refresh()))->response()->setStatusCode(201);
    }

    public function updateLesson(SaveLessonRequest $request, Course $course, Section $section, Lesson $lesson)
    {
        $this->authorizeLesson($course, $section, $lesson);
        $data = $request->validated();

        return new LessonResource($this->courses->edit($course, function (Course $locked) use ($section, $lesson, $data): Lesson {
            $lesson = $locked->sections()->findOrFail($section->id)->lessons()->findOrFail($lesson->id);
            if (isset($data['section_id']) && (int) $data['section_id'] !== $section->id) {
                $newSection = $locked->sections()->findOrFail($data['section_id']);
                $data['position'] = $this->nextPosition($newSection->lessons());
            }
            $lesson->update($data);

            return $lesson;
        }));
    }

    public function destroyLesson(Course $course, Section $section, Lesson $lesson)
    {
        $this->authorizeLesson($course, $section, $lesson);
        $paths = $this->courses->edit($course, function (Course $locked) use ($section, $lesson): array {
            $lesson = $locked->sections()->findOrFail($section->id)->lessons()->findOrFail($lesson->id);
            $this->ensureDeletable($locked, [$lesson->id]);
            $lesson->delete();

            return $this->materials->paths($lesson);
        });
        $this->materials->deleteFiles($paths);

        return response()->noContent();
    }

    public function reorder(Request $request, Course $course, ?Section $section = null)
    {
        Gate::authorize('manage', $course);
        $ids = $request->validate(['ids' => ['present', 'array', 'list'], 'ids.*' => ['integer', 'distinct']])['ids'];

        $this->courses->edit($course, function (Course $locked) use ($section, $ids): void {
            $items = $section ? $locked->sections()->findOrFail($section->id)->lessons() : $locked->sections();
            $actual = $items->pluck('id')->all();
            $requested = array_map('intval', $ids);
            if (count($actual) !== count($requested) || array_diff($requested, $actual)) {
                throw ValidationException::withMessages(['ids' => 'Send each item in this list exactly once.']);
            }

            foreach ($requested as $position => $id) {
                (clone $items)->whereKey($id)->update(['position' => $position + 1]);
            }
        });

        return response()->noContent();
    }

    public function material(Request $request, Course $course, Section $section, Lesson $lesson, string $kind, ?string $asset = null)
    {
        $this->authorizeLesson($course, $section, $lesson);
        abort_if($kind === 'video' && $asset !== null, 404);
        abort_if($kind !== 'video' && $request->isMethod('DELETE') && $asset === null, 404);
        $types = match ($kind) {
            'video' => ['mimes:mp4,webm', 'max:102400'],
            'pdf' => ['mimes:pdf', 'max:20480'],
            default => ['mimes:pdf,txt,zip,docx,pptx,xlsx,csv,png,jpg,jpeg', 'max:20480'],
        };
        $file = $request->isMethod('DELETE') ? null : $request->validate(['file' => ['required', 'file', ...$types]])['file'];

        return new LessonResource($this->materials->change($course, $lesson, $kind, $file, $asset));
    }

    private function authorizeLesson(Course $course, Section $section, Lesson $lesson): void
    {
        Gate::authorize('manage', $course);
        abort_unless($section->course_id === $course->id && $lesson->section_id === $section->id, 404);
    }

    private function nextPosition(HasMany $items): int
    {
        return (int) $items->max('position') + 1;
    }

    private function ensureDeletable(Course $course, array $ids): void
    {
        if ($ids === []) {
            return;
        }
        abort_if(
            $course->enrollments()->exists(),
            409,
            'Cannot delete lessons from a course with student enrollments.'
        );

        $lessons = Lesson::query()->whereIn('id', $ids);
        abort_if((clone $lessons)->where(fn ($query) => $query->has('progress')->orWhereHas('quizzes.attempts'))->exists(),
            409, 'This content has recorded student progress or quiz attempts.');
        abort_if($course->status === CourseStatus::Published
            && ! Lesson::query()->whereHas('section', fn ($query) => $query->where('course_id', $course->id))
                ->whereNotIn('id', $ids)->exists(), 409, 'Unpublish the course before removing its last lesson.');
    }
}
