<?php

namespace Database\Factories;

use App\Models\Lesson;
use App\Models\Section;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Lesson> */
class LessonFactory extends Factory
{
    protected $model = Lesson::class;

    public function definition(): array
    {
        return ['section_id' => Section::factory(), 'title' => fake()->sentence(4), 'content' => fake()->paragraphs(3, true), 'video_path' => null, 'materials' => [['name' => 'Lesson notes', 'path' => '/fixtures/notes.pdf']], 'duration_seconds' => fake()->numberBetween(300, 3600), 'position' => fake()->numberBetween(0, 20), 'is_preview' => fake()->boolean(20)];
    }
}
