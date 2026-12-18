<?php

namespace Tests\Feature\Marketplace;

use App\Models\CareerPath;
use App\Models\Category;
use App\Models\Course;
use App\Models\Review;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LandingPageTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/marketplace/landing';

    public function test_a_guest_can_load_an_empty_landing_page(): void
    {
        $this->getJson(self::URL)->assertOk()->assertExactJson(['data' => [
            'featured_courses' => [],
            'categories' => [],
            'top_instructors' => [],
            'career_paths' => [],
            'testimonials' => [],
        ]]);
    }

    public function test_only_public_fields_and_visible_course_reviews_reach_a_guest(): void
    {
        $instructor = User::factory()->approvedInstructor()->create([
            'phone' => 'PRIVATE', 'cv_path' => 'private/cv.pdf', 'avatar' => 'avatars/avatar.jpg',
        ]);
        $course = Course::factory()->published()->free()->for($instructor, 'instructor')->create([
            'thumbnail' => 'courses/photo.jpg', 'level' => 'beginner',
        ]);
        $category = $course->category;
        $path = CareerPath::factory()->create();
        $skill = Skill::factory()->create();
        $path->skills()->attach($skill);
        Review::factory()->for($course)->create(['rating' => 4, 'comment' => 'Helpful course']);
        Review::factory()->for($course)->create(['rating' => 1, 'is_hidden' => true]);
        Review::factory()->for($course)->create(['rating' => 5, 'comment' => '   ']);
        Review::factory()->create(['course_id' => null, 'instructor_id' => $instructor->id]);

        $this->getJson(self::URL)->assertOk()->assertExactJson(['data' => [
            'featured_courses' => [[
                'id' => $course->id, 'title' => $course->title, 'description' => $course->description,
                'level' => 'beginner', 'price' => '0.00', 'rating' => 4.5,
                'thumbnail_url' => url('storage/courses/photo.jpg'),
                'instructor' => ['id' => $instructor->id, 'name' => $instructor->name],
                'category' => ['id' => $category->id, 'name' => $category->name],
            ]],
            'categories' => [['id' => $category->id, 'name' => $category->name, 'courses_count' => 1]],
            'top_instructors' => [[
                'id' => $instructor->id, 'name' => $instructor->name,
                'avatar_url' => url('storage/avatars/avatar.jpg'), 'courses_count' => 1,
            ]],
            'career_paths' => [[
                'id' => $path->id, 'title' => $path->title, 'description' => $path->description,
                'skills' => [$skill->name],
            ]],
            'testimonials' => [['course_title' => $course->title, 'comment' => 'Helpful course', 'rating' => 4]],
        ]]);
    }

    public function test_nonpublic_courses_do_not_leak_via_reviews_counts_or_filters(): void
    {
        $public = Course::factory()->published()->create();
        $hidden = [
            Course::factory()->draft()->for($public->category)->for($public->instructor, 'instructor')->create(),
            Course::factory()->create(['status' => 'suspended']),
            Course::factory()->published()->create(['deleted_at' => now()]),
        ];
        foreach ([
            User::factory()->pendingInstructor(),
            User::factory()->approvedInstructor()->state(['status' => 'blocked']),
            User::factory()->approvedInstructor()->state(['instructor_status' => 'suspended']),
            User::factory()->approvedInstructor()->state(['deleted_at' => now()]),
            User::factory()->student(),
        ] as $factory) {
            $hidden[] = Course::factory()->published()->for($factory, 'instructor')->create();
        }
        foreach ($hidden as $course) {
            Review::factory()->for($course)->create();
        }

        $this->getJson(self::URL.'?status=draft&include=lessons')
            ->assertOk()
            ->assertJsonCount(1, 'data.featured_courses')
            ->assertJsonPath('data.featured_courses.0.id', $public->id)
            ->assertJsonPath('data.featured_courses.0.rating', null)
            ->assertJsonCount(1, 'data.top_instructors')
            ->assertJsonPath('data.top_instructors.0.courses_count', 1)
            ->assertJsonCount(1, 'data.categories')
            ->assertJsonPath('data.categories.0.courses_count', 1)
            ->assertJsonPath('data.testimonials', []);
    }

    public function test_the_filter_only_changes_featured_courses_and_preserves_choices(): void
    {
        $single = Course::factory()->published()->create(['price' => 35]);
        $category = Category::factory()->create();
        $instructor = User::factory()->approvedInstructor()->create();
        Course::factory()->published()->count(2)->for($category)->for($instructor, 'instructor')->create();

        $this->getJson(self::URL.'?category_id='.$single->category_id)
            ->assertOk()->assertJsonCount(1, 'data.featured_courses')
            ->assertJsonPath('data.featured_courses.0.id', $single->id)
            ->assertJsonPath('data.featured_courses.0.price', '35.00')
            ->assertJsonCount(2, 'data.categories')
            ->assertJsonPath('data.categories.0.id', $category->id)
            ->assertJsonPath('data.top_instructors.0.id', $instructor->id);

        $empty = Category::factory()->create();
        $this->getJson(self::URL.'?category_id='.$empty->id)
            ->assertOk()->assertJsonPath('data.featured_courses', []);
    }

    public function test_invalid_category_ids_return_422(): void
    {
        foreach (['0', '-1', 'text', '3.5'] as $value) {
            $this->getJson(self::URL.'?category_id='.$value)
                ->assertUnprocessable()->assertJsonValidationErrors('category_id');
        }
    }

    public function test_six_latest_courses_are_stable_even_when_creation_times_match(): void
    {
        $this->freezeTime();
        $courses = Course::factory()->published()->count(7)->create();
        Course::factory()->published()->create(['created_at' => now()->subDay()]);

        $this->getJson(self::URL)->assertOk()
            ->assertJsonCount(6, 'data.featured_courses')
            ->assertJsonPath('data.featured_courses.0.id', $courses[6]->id)
            ->assertJsonPath('data.featured_courses.5.id', $courses[1]->id)
            ->assertJsonCount(4, 'data.top_instructors');
    }
}
