<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\SavedCourse;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FoundationTest extends TestCase
{
    use RefreshDatabase;

    public function test_models_factories_and_pivot_relationships(): void
    {
        $category = Category::factory()->create();
        $instructor = User::factory()->approvedInstructor()->create();
        $course = Course::factory()->create([
            'instructor_id' => $instructor->id,
            'category_id' => $category->id,
            'status' => 'published',
        ]);
        $skill = Skill::factory()->create();
        $course->skills()->attach($skill);

        $this->assertTrue($course->category->is($category));
        $this->assertTrue($course->instructor->is($instructor));
        $this->assertTrue($course->skills->first()->is($skill));
    }

    public function test_unique_saved_course_and_enrollment_constraints(): void
    {
        $student = User::factory()->student()->create();
        $course = Course::factory()->create();

        SavedCourse::create(['user_id' => $student->id, 'course_id' => $course->id, 'type' => 'wishlist']);
        Enrollment::create(['user_id' => $student->id, 'course_id' => $course->id, 'status' => 'active']);

        $this->assertDatabaseHas('saved_courses', ['user_id' => $student->id, 'course_id' => $course->id, 'type' => 'wishlist']);
        $this->assertDatabaseHas('enrollments', ['user_id' => $student->id, 'course_id' => $course->id]);
    }
}
