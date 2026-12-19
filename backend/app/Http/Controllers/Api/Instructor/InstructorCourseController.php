<?php

namespace App\Http\Controllers\Api\Instructor;

use App\Enums\CourseLevel;
use App\Enums\CourseStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Instructor\SaveCourseRequest;
use App\Http\Resources\Instructor\CourseResource;
use App\Models\Category;
use App\Models\Course;
use App\Models\Skill;
use App\Services\Instructor\CourseService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class InstructorCourseController extends Controller
{
    public function requestApproval(Course $course, CourseService $service)
    {
        Gate::authorize('manage', $course);

        return $this->resource(
            $service->requestApproval($course)
        );
    }

    public function __construct(private readonly CourseService $courses) {}

    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'integer'],
            'status' => ['nullable', Rule::enum(CourseStatus::class)],
            'level' => ['nullable', Rule::enum(CourseLevel::class)],
            'page' => ['sometimes', 'integer', 'min:1'],
        ]);

        return CourseResource::collection($request->user()->courses()
            ->with('category:id,name')
            ->withCount(['sections', 'enrollments'])
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where(
                fn ($fields) => $fields->where('title', 'like', "%{$search}%")->orWhere('description', 'like', "%{$search}%"),
            ))
            ->when($filters['category'] ?? null, fn ($query, $value) => $query->where('category_id', $value))
            ->when($filters['status'] ?? null, fn ($query, $value) => $query->where('status', $value))
            ->when($filters['level'] ?? null, fn ($query, $value) => $query->where('level', $value))
            ->latest('id')->paginate(15)->withQueryString());
    }

    public function store(SaveCourseRequest $request)
    {
        $course = $this->courses->save($request->user(), $request->validated());

        return $this->resource($course)->response()->setStatusCode(201);
    }

    public function show(Course $course): CourseResource
    {
        Gate::authorize('manage', $course);

        return $this->resource($course);
    }

    public function update(SaveCourseRequest $request, Course $course): CourseResource
    {
        return $this->resource($this->courses->save($request->user(), $request->validated(), $course));
    }

    public function destroy(Course $course)
    {
        Gate::authorize('manage', $course);
        $this->courses->edit($course, function (Course $locked): void {
            abort_unless($locked->status === CourseStatus::Draft
                && ! $locked->enrollments()->exists() && ! $locked->orderItems()->exists(),
                409, 'Only a draft course without orders or enrollments can be deleted.');
            $locked->delete();
        });

        return response()->json(['message' => 'Course deleted.']);
    }

    public function thumbnail(Request $request, Course $course): CourseResource
    {
        Gate::authorize('manage', $course);
        $data = $request->validate(['thumbnail' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120']]);

        return $this->resource($this->courses->thumbnail($course, $data['thumbnail']));
    }

    public function category(Request $request, Course $course): CourseResource
    {
        Gate::authorize('manage', $course);
        $data = $request->validate(['category_id' => ['required', 'integer', 'exists:categories,id']]);
        $course = $this->courses->edit($course, function (Course $locked) use ($data): Course {
            $locked->update($data);

            return $locked;
        });

        return $this->resource($course);
    }

    public function skills(Request $request, Course $course): CourseResource
    {
        Gate::authorize('manage', $course);
        $data = $request->validate([
            'skill_ids' => ['required', 'array', 'min:1', 'max:100'],
            'skill_ids.*' => ['integer', 'distinct', 'exists:skills,id'],
        ]);
        $course = $this->courses->edit($course, function (Course $locked) use ($data, $request): Course {
            if ($request->isMethod('DELETE')) {
                $locked->skills()->detach($data['skill_ids']);
            } else {
                $locked->skills()->syncWithoutDetaching($data['skill_ids']);
            }

            return $locked;
        });

        return $this->resource($course);
    }

    public function status(Course $course, string $action): CourseResource
    {
        Gate::authorize('manage', $course);
        $status = $action === 'publish' ? CourseStatus::Published : CourseStatus::Draft;

        return $this->resource($this->courses->transition($course, $status));
    }

    public function categories()
    {
        return ['data' => Category::query()->orderBy('name')->get(['id', 'name'])];
    }

    public function skillOptions()
    {
        return ['data' => Skill::query()->orderBy('name')->get(['id', 'name'])];
    }

    public function options(Request $request)
    {
        return ['data' => $request->user()->courses()->orderBy('title')->get(['id', 'title'])];
    }

    private function resource(Course $course): CourseResource
    {
        return new CourseResource($course->load(['category:id,name', 'skills:id,name'])->loadCount(['sections', 'enrollments']));
    }
}
