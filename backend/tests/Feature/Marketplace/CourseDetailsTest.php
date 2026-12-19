<?php

namespace Tests\Feature\Marketplace;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\Review;
use App\Models\Section;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CourseDetailsTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/marketplace/courses/';

    public function test_guest_gets_ordered_curriculum_without_private_content(): void
    {
        $instructor = User::factory()->approvedInstructor()->create(['bio' => 'Teacher bio', 'cv_path' => 'private-cv.pdf']);
        $course = Course::factory()->published()->for($instructor, 'instructor')->create(['price' => 15]);
        $skill = Skill::factory()->create(['name' => 'React']);
        $course->skills()->attach($skill);
        $second = Section::factory()->for($course)->create(['position' => 2]);
        $first = Section::factory()->for($course)->create(['position' => 1]);
        $later = Lesson::factory()->for($first)->create(['position' => 2, 'duration_seconds' => 120, 'is_preview' => false, 'content' => 'SECRET_CONTENT', 'video_path' => 'SECRET_VIDEO']);
        $earlier = Lesson::factory()->for($first)->create(['position' => 1, 'duration_seconds' => 60, 'is_preview' => true, 'content' => 'PREVIEW_CONTENT', 'video_path' => 'PREVIEW_VIDEO']);
        $response = $this->getJson(self::URL.$course->id)->assertOk()
            ->assertJsonPath('data.id', $course->id)
            ->assertJsonPath('data.price', '15.00')
            ->assertJsonPath('data.instructor.bio', 'Teacher bio')
            ->assertJsonPath('data.skills.0.name', 'React')
            ->assertJsonPath('data.sections_count', 2)
            ->assertJsonPath('data.lessons_count', 2)
            ->assertJsonPath('data.duration_seconds', 180)
            ->assertJsonPath('data.sections.0.id', $first->id)
            ->assertJsonPath('data.sections.0.lessons.0.id', $earlier->id)
            ->assertJsonPath('data.sections.0.lessons.0.is_preview', true)
            ->assertJsonPath('data.sections.0.lessons.1.id', $later->id)
            ->assertJsonPath('data.sections.1.id', $second->id)
            ->assertJsonPath('data.sections.1.lessons', [])
            ->assertJsonMissingPath('data.instructor.email')
            ->assertJsonMissingPath('data.instructor.cv_path');
        $this->assertEqualsCanonicalizing(['id', 'title', 'position', 'duration_seconds', 'is_preview'], array_keys($response->json('data.sections.0.lessons.0')));
        $this->assertEqualsCanonicalizing(['id', 'name', 'bio', 'avatar_url'], array_keys($response->json('data.instructor')));
        $response->assertDontSee('SECRET_CONTENT')->assertDontSee('SECRET_VIDEO')->assertDontSee('PREVIEW_CONTENT')->assertDontSee('PREVIEW_VIDEO')->assertDontSee('private-cv.pdf')->assertDontSee('/fixtures/notes.pdf');
    }

    public function test_nonpublic_courses_and_unknown_ids_return_404(): void
    {
        $courses = [
            Course::factory()->draft()->create(),
            Course::factory()->create(['status' => 'suspended']),
            Course::factory()->published()->create(['deleted_at' => now()]),
            Course::factory()->published()->for(User::factory()->pendingInstructor(), 'instructor')->create(),
            Course::factory()->published()->for(User::factory()->approvedInstructor()->state(['status' => 'blocked']), 'instructor')->create(),
            Course::factory()->published()->for(User::factory()->approvedInstructor()->state(['deleted_at' => now()]), 'instructor')->create(),
        ];

        foreach ($courses as $course) {
            $this->getJson(self::URL.$course->id)->assertNotFound()->assertJsonMissingPath('data');
        }
        foreach (['999999', 'abc', '0', '0001', '184467440737095516160000'] as $id) {
            $this->getJson(self::URL.$id)->assertNotFound();
        }
    }

    public function test_only_latest_ten_visible_reviews_and_all_visible_rating_are_returned(): void
    {
        $this->freezeTime();
        $course = Course::factory()->published()->create();
        Review::factory()->count(11)->for($course)->create(['rating' => 4, 'comment' => 'Public review']);
        $latest = Review::factory()->for($course)->create(['rating' => 5]);
        Review::factory()->for($course)->create(['rating' => 1, 'comment' => 'Hidden review', 'is_hidden' => true]);
        $r = $this->getJson(self::URL.$course->id)->assertOk()
            ->assertJsonPath('data.reviews_count', 12)
            ->assertJsonPath('data.rating', 4.1)
            ->assertJsonCount(10, 'data.reviews')
            ->assertJsonPath('data.reviews.0.id', $latest->id)
            ->assertDontSee('Hidden review');
        $this->assertEqualsCanonicalizing(['id', 'rating', 'comment', 'created_at'], array_keys($r->json('data.reviews.0')));
    }

    public function test_empty_course_details_are_valid(): void
    {
        $course = Course::factory()->published()->free()->create();
        $this->getJson(self::URL.$course->id)->assertOk()
            ->assertJsonPath('data.price', '0.00')
            ->assertJsonPath('data.rating', null)
            ->assertJsonPath('data.reviews', [])
            ->assertJsonPath('data.reviews_count', 0)
            ->assertJsonPath('data.skills', [])
            ->assertJsonPath('data.sections', [])
            ->assertJsonPath('data.lessons_count', 0)
            ->assertJsonPath('data.duration_seconds', 0);
    }

    public function test_related_courses_are_bounded_public_same_category_and_exclude_current_course(): void
    {
        $course = Course::factory()->published()->create();
        $related = Course::factory()->published()->count(4)->create(['category_id' => $course->category_id]);
        $draft = Course::factory()->draft()->create(['category_id' => $course->category_id]);
        $blocked = Course::factory()->published()->for(User::factory()->approvedInstructor()->state(['status' => 'blocked']), 'instructor')->create(['category_id' => $course->category_id]);
        $other = Course::factory()->published()->create();
        $ids = array_column($this->getJson(self::URL.$course->id)->assertOk()->assertJsonCount(3, 'data.related_courses')->json('data.related_courses'), 'id');
        $this->assertSame($related->pluck('id')->sortDesc()->take(3)->values()->all(), $ids);
        $this->assertEmpty(array_intersect($ids, [$course->id, $draft->id, $blocked->id, $other->id]));
        $this->getJson(self::URL.$other->id)->assertOk()->assertJsonPath('data.related_courses', []);
    }
}
