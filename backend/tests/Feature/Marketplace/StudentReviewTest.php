<?php

namespace Tests\Feature\Marketplace;

use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Review;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentReviewTest extends TestCase
{
    use RefreshDatabase;

    private function url(string $type, int $id): string
    {
        return '/api/marketplace/reviews/'.$type.'/'.$id;
    }

    public function test_guest_and_ineligible_accounts_are_rejected(): void
    {
        $course = Course::factory()->published()->create();
        $url = $this->url('course', $course->id);
        $this->getJson($url)->assertUnauthorized();
        $this->postJson($url, ['rating' => 4])->assertUnauthorized();
        foreach ([User::factory()->admin()->create(), User::factory()->approvedInstructor()->create(),
            User::factory()->student()->unverified()->create(), User::factory()->student()->state(['status' => 'blocked'])->create()] as $user) {
            Sanctum::actingAs($user);
            $this->getJson($url)->assertForbidden();
            $this->postJson($url, ['rating' => 4])->assertForbidden();
            $this->putJson($url, ['rating' => 4])->assertForbidden();
            $this->deleteJson($url)->assertForbidden();
        }
    }

    public function test_course_review_crud_and_public_rating_refresh(): void
    {
        $student = User::factory()->student()->create();
        $course = Course::factory()->published()->create();
        Enrollment::factory()->for($student)->for($course)->create();
        Sanctum::actingAs($student);
        $url = $this->url('course', $course->id);
        $this->getJson($url)->assertOk()->assertExactJson(['data' => ['eligible' => true, 'review' => null]]);
        $id = $this->postJson($url, ['rating' => 4, 'comment' => 'Useful'])->assertCreated()->assertJsonPath('data.rating', 4)->json('data.id');
        $this->postJson($url, ['rating' => 5])->assertConflict();
        $this->putJson($url, ['rating' => 5, 'comment' => 'Updated'])->assertOk()->assertJsonPath('data.id', $id);
        $this->getJson('/api/marketplace/courses/'.$course->id)->assertOk()->assertJsonPath('data.rating', 5)->assertJsonPath('data.reviews_count', 1);
        $this->deleteJson($url)->assertNoContent();
        $this->getJson('/api/marketplace/courses/'.$course->id)->assertOk()->assertJsonPath('data.rating', null)->assertJsonPath('data.reviews_count', 0);
        $this->assertDatabaseCount('reviews', 0);
    }

    public function test_instructor_review_requires_eligible_course_and_is_unique_per_instructor(): void
    {
        $student = User::factory()->student()->create();
        $course = Course::factory()->published()->create();
        $url = $this->url('instructor', $course->instructor_id);
        Sanctum::actingAs($student);
        $this->getJson($url)->assertOk()->assertJsonPath('data.eligible', false);
        $this->postJson($url, ['rating' => 4])->assertForbidden();
        Enrollment::factory()->for($student)->for($course)->create(['status' => 'completed']);
        $this->postJson($url, ['rating' => 4])->assertCreated();
        $this->assertDatabaseHas('reviews', ['user_id' => $student->id, 'course_id' => null, 'instructor_id' => $course->instructor_id]);
        $this->postJson($url, ['rating' => 5])->assertConflict();
        $this->getJson('/api/marketplace/instructors/'.$course->instructor_id)->assertOk()->assertJsonPath('data.rating', 4);
        $this->putJson($url, ['rating' => 2])->assertOk();
        $this->deleteJson($url)->assertNoContent();
        $this->assertDatabaseCount('reviews', 0);
    }

    public function test_owner_scope_validation_and_no_access_after_revocation(): void
    {
        $a = User::factory()->student()->create();
        $b = User::factory()->student()->create();
        $course = Course::factory()->published()->create();
        $review = Review::factory()->for($a)->for($course)->create();
        Sanctum::actingAs($b);
        $url = $this->url('course', $course->id);
        $this->getJson($url)->assertOk()->assertExactJson(['data' => ['eligible' => false, 'review' => null]]);
        $this->postJson($url, ['rating' => 6, 'comment' => str_repeat('x', 2001), 'user_id' => $a->id, 'is_hidden' => false])->assertUnprocessable()
            ->assertJsonValidationErrors(['rating', 'comment', 'user_id', 'is_hidden']);
        $this->putJson($url, ['rating' => 1])->assertNotFound();
        $this->deleteJson($url)->assertNotFound();
        Enrollment::factory()->for($b)->for($course)->create(['status' => 'revoked']);
        $this->postJson($url, ['rating' => 1])->assertForbidden();
        $this->assertDatabaseHas('reviews', ['id' => $review->id, 'user_id' => $a->id]);
    }

    public function test_hidden_review_cannot_be_edited_deleted_or_reposted(): void
    {
        $student = User::factory()->student()->create();
        $course = Course::factory()->published()->create();
        Enrollment::factory()->for($student)->for($course)->create();
        $review = Review::factory()->for($student)->for($course)->create(['is_hidden' => true]);
        Sanctum::actingAs($student);
        $url = $this->url('course', $course->id);
        $this->getJson($url)->assertOk()->assertJsonPath('data.review.is_hidden', true);
        $this->postJson($url, ['rating' => 4])->assertConflict();
        $this->putJson($url, ['rating' => 4])->assertConflict();
        $this->deleteJson($url)->assertConflict();
        $this->getJson('/api/marketplace/courses/'.$course->id)->assertOk()->assertJsonPath('data.reviews_count', 0);
        $this->assertDatabaseHas('reviews', ['id' => $review->id, 'is_hidden' => true]);
    }

    public function test_unpublished_courses_and_ineligible_instructors_are_not_reviewable(): void
    {
        $student = User::factory()->student()->create();
        $course = Course::factory()->draft()->create();
        Enrollment::factory()->for($student)->for($course)->create();
        Sanctum::actingAs($student);
        $this->postJson($this->url('course', $course->id), ['rating' => 4])->assertNotFound();
        $this->postJson($this->url('instructor', $course->instructor_id), ['rating' => 4])->assertForbidden();
        $pending = User::factory()->pendingInstructor()->create();
        $this->postJson($this->url('instructor', $pending->id), ['rating' => 4])->assertNotFound();
        $this->assertDatabaseCount('reviews', 0);
    }
}
