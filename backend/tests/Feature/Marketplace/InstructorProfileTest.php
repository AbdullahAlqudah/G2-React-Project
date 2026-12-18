<?php

namespace Tests\Feature\Marketplace;

use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Review;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InstructorProfileTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/marketplace/instructors/';

    public function test_guest_gets_only_public_instructor_fields_and_courses(): void
    {
        $instructor = User::factory()->approvedInstructor()->create(['bio' => 'Public bio', 'cv_path' => 'secret-cv.pdf', 'phone' => 'secret-phone']);
        $course = Course::factory()->published()->for($instructor, 'instructor')->create();
        Course::factory()->draft()->for($instructor, 'instructor')->create();
        Course::factory()->for($instructor, 'instructor')->create(['status' => 'suspended']);
        Course::factory()->published()->for($instructor, 'instructor')->create(['deleted_at' => now()]);
        Course::factory()->published()->create();

        $r = $this->getJson(self::URL.$instructor->id)->assertOk()
            ->assertJsonPath('data.id', $instructor->id)->assertJsonPath('data.bio', 'Public bio')
            ->assertJsonPath('data.courses_count', 1)->assertJsonPath('data.courses.0.id', $course->id)
            ->assertJsonCount(1, 'data.courses')->assertJsonMissingPath('data.email')
            ->assertJsonMissingPath('data.phone')->assertJsonMissingPath('data.cv_path')
            ->assertDontSee('secret-cv.pdf')->assertDontSee('secret-phone');
        $this->assertEqualsCanonicalizing(
            ['id', 'name', 'bio', 'avatar_url', 'rating', 'reviews_count', 'courses_count', 'students_count', 'courses', 'courses_meta', 'reviews'],
            array_keys($r->json('data'))
        );
    }

    public function test_students_count_is_distinct_active_students_with_available_enrollments(): void
    {
        $instructor = User::factory()->approvedInstructor()->create();
        $a = Course::factory()->published()->for($instructor, 'instructor')->create();
        $b = Course::factory()->published()->for($instructor, 'instructor')->create();
        $draft = Course::factory()->draft()->for($instructor, 'instructor')->create();
        $student = User::factory()->student()->create();
        Enrollment::factory()->for($student)->for($a)->create(['status' => 'active']);
        Enrollment::factory()->for($student)->for($b)->create(['status' => 'completed']);
        Enrollment::factory()->for($a)->create(['status' => 'completed']);
        Enrollment::factory()->for($b)->create(['status' => 'revoked']);
        Enrollment::factory()->for($draft)->create(['status' => 'active']);
        Enrollment::factory()->for(User::factory()->student()->state(['status' => 'blocked']))->for($a)->create(['status' => 'active']);
        Enrollment::factory()->for(User::factory()->admin())->for($b)->create(['status' => 'active']);
        $this->getJson(self::URL.$instructor->id)->assertOk()->assertJsonPath('data.students_count', 2);
    }

    public function test_only_visible_instructor_reviews_count_and_latest_ten_are_returned(): void
    {
        $this->freezeTime();
        $instructor = User::factory()->approvedInstructor()->create();
        $course = Course::factory()->published()->for($instructor, 'instructor')->create();
        Review::factory()->count(11)->create(['course_id' => null, 'instructor_id' => $instructor->id, 'rating' => 4]);
        $latest = Review::factory()->create(['course_id' => null, 'instructor_id' => $instructor->id, 'rating' => 5]);
        Review::factory()->create(['course_id' => null, 'instructor_id' => $instructor->id, 'is_hidden' => true, 'rating' => 1, 'comment' => 'Hidden instructor review']);
        Review::factory()->for($course)->create(['rating' => 1, 'comment' => 'Course only review']);
        $r = $this->getJson(self::URL.$instructor->id)->assertOk()
            ->assertJsonPath('data.rating', 4.1)->assertJsonPath('data.reviews_count', 12)
            ->assertJsonCount(10, 'data.reviews')->assertJsonPath('data.reviews.0.id', $latest->id)
            ->assertDontSee('Hidden instructor review')->assertDontSee('Course only review');
        $this->assertEqualsCanonicalizing(['id', 'rating', 'comment', 'created_at'], array_keys($r->json('data.reviews.0')));
    }

    public function test_ineligible_and_unknown_instructors_return_not_found(): void
    {
        foreach ([
            User::factory()->student()->create(),
            User::factory()->admin()->create(),
            User::factory()->pendingInstructor()->create(),
            User::factory()->approvedInstructor()->create(['status' => 'blocked']),
            User::factory()->approvedInstructor()->create(['deleted_at' => now()]),
        ] as $user) {
            $this->getJson(self::URL.$user->id)->assertNotFound()->assertJsonMissingPath('data');
        }
        foreach (['999999', 'abc', '0', '0001', '184467440737095516160000'] as $id) {
            $this->getJson(self::URL.$id)->assertNotFound();
        }
    }

    public function test_empty_profile_and_course_pagination_validation(): void
    {
        $instructor = User::factory()->approvedInstructor()->create();
        $this->getJson(self::URL.$instructor->id)->assertOk()->assertJsonPath('data.rating', null)
            ->assertJsonPath('data.students_count', 0)->assertJsonPath('data.reviews', [])
            ->assertJsonPath('data.courses', [])->assertJsonPath('data.courses_count', 0);
        $this->freezeTime();
        $courses = Course::factory()->count(10)->published()->for($instructor, 'instructor')->create();
        $this->getJson(self::URL.$instructor->id)->assertOk()->assertJsonPath('data.courses_count', 10)
            ->assertJsonPath('data.courses_meta.last_page', 2)->assertJsonCount(9, 'data.courses')
            ->assertJsonPath('data.courses.0.id', $courses->last()->id);
        $this->getJson(self::URL.$instructor->id.'?page=2')->assertOk()->assertJsonCount(1, 'data.courses')
            ->assertJsonPath('data.courses.0.id', $courses->first()->id);
        $this->getJson(self::URL.$instructor->id.'?page=0')->assertUnprocessable()->assertJsonValidationErrors('page');
    }
}
