<?php

namespace App\Services\Instructor;

use App\Models\Course;
use App\Models\Lesson;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class LessonMaterials
{
    public const DIRECTORY = 'instructor/lessons/';

    public function __construct(private readonly CourseService $courses) {}

    public function change(Course $course, Lesson $lesson, string $kind, ?UploadedFile $file, ?string $id = null): Lesson
    {
        $path = $file?->store(rtrim(self::DIRECTORY, '/'), 'local');
        abort_if($file && ! $path, 503, 'Learning material storage is unavailable.');

        try {
            [$updated, $old] = $this->courses->edit($course, function (Course $locked) use ($lesson, $kind, $file, $id, $path): array {
                $lesson = Lesson::query()->whereHas('section', fn ($query) => $query->where('course_id', $locked->id))
                    ->lockForUpdate()->findOrFail($lesson->id);

                if ($kind === 'video') {
                    abort_if(! $file && ! $lesson->video_path, 404);
                    $old = $lesson->video_path;
                    $lesson->update(['video_path' => $path]);

                    return [$lesson, $old];
                }

                $materials = collect($lesson->materials ?? [])->values()->map(fn (array $item, int $index) => [
                    ...$item,
                    'id' => $item['id'] ?? "legacy-{$index}",
                ]);
                $index = $id === null ? false : $materials->search(fn (array $item) => $item['id'] === $id);
                abort_if($id !== null && $index === false, 404);
                abort_if($index !== false && ($materials[$index]['kind'] ?? 'resource') !== $kind, 404);
                $old = $index === false ? null : ($materials[$index]['path'] ?? null);

                if ($file) {
                    $item = [
                        'id' => $id ?? (string) Str::uuid(),
                        'kind' => $kind,
                        'name' => Str::limit($file->getClientOriginalName(), 200, ''),
                        'path' => $path,
                    ];
                    $index === false ? $materials->push($item) : $materials->put($index, $item);
                } else {
                    $materials->forget($index);
                }

                $lesson->update(['materials' => $materials->values()->all()]);

                return [$lesson, $old];
            });
        } catch (Throwable $exception) {
            $this->deleteFiles([$path]);
            throw $exception;
        }

        $this->deleteFiles([$old]);

        return $updated;
    }

    public function paths(Lesson $lesson): array
    {
        return [$lesson->video_path, ...array_column($lesson->materials ?? [], 'path')];
    }

    public function deleteFiles(array $paths): void
    {
        $paths = array_filter($paths, fn ($path) => is_string($path) && str_starts_with($path, self::DIRECTORY));
        Storage::disk('local')->delete(array_values($paths));
    }
}
