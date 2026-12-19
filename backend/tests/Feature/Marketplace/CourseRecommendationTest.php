<?php

namespace Tests\Feature\Marketplace;

use App\Models\CareerPath;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourseRecommendationTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/marketplace/recommendations';

    protected function setUp(): void
    {
        parent::setUp();
        config([
    'services.gemini.key' => 'fake-testing-key',
    'services.gemini.model' => 'fake-test-model',
    'services.gemini.models' => ['fake-test-model'],
]);
        Http::preventStrayRequests();
    }

    private function setupGoal(): array
    {
        $path = CareerPath::factory()->create(['title' => 'Web Developer']);
        $skill = Skill::factory()->create(['name' => 'React']);
        $path->skills()->attach($skill, ['required_level' => 'intermediate']);
        $student = User::factory()->student()->create(['career_path_id' => $path->id]);
        Sanctum::actingAs($student);

        return [$student, $path, $skill];
    }

    private function course(Skill $skill, array $attributes = []): Course
    {
        $course = Course::factory()->published()->create(['level' => 'beginner', 'price' => 0, ...$attributes]);
        $course->skills()->attach($skill);

        return $course;
    }

    private function fakeGemini(array $rows): void
    {
        Http::fake(['*' => Http::response(['candidates' => [[
            'finishReason' => 'STOP', 'content' => ['parts' => [['text' => json_encode(['recommendations' => $rows])]]],
        ]]])]);
    }

    public function test_guest_and_ineligible_accounts_are_rejected(): void
    {
        $this->getJson(self::URL)->assertUnauthorized();
        $this->postJson(self::URL)->assertUnauthorized();
        $this->putJson(self::URL.'/career-goal')->assertUnauthorized();
        foreach ([User::factory()->admin()->create(), User::factory()->approvedInstructor()->create(), User::factory()->unverified()->create(), User::factory()->create(['status' => 'blocked'])] as $user) {
            Sanctum::actingAs($user);
            $this->getJson(self::URL)->assertForbidden();
            $this->putJson(self::URL.'/career-goal')->assertForbidden();
            $this->postJson(self::URL)->assertForbidden();
        }
        Http::assertNothingSent();
    }

    public function test_goal_selection_is_owner_scoped_and_unknown_skills_are_not_invented(): void
    {
        $student = User::factory()->create();
        $other = User::factory()->create();
        $path = CareerPath::factory()->create();
        $skill = Skill::factory()->create();
        $path->skills()->attach($skill, ['required_level' => 'advanced']);
        Sanctum::actingAs($student);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.career_path', null)->assertJsonPath('data.career_paths.0.id', $path->id);
        $this->postJson(self::URL)->assertConflict();
        $this->putJson(self::URL.'/career-goal', ['career_path_id' => 999999])->assertUnprocessable();
        $this->putJson(self::URL.'/career-goal', ['career_path_id' => $path->id, 'user_id' => $other->id])->assertUnprocessable();
        $this->putJson(self::URL.'/career-goal', ['career_path_id' => $path->id])->assertOk()
            ->assertJsonPath('data.assessment', 'not_assessed')->assertJsonPath('data.student_level', null)
            ->assertJsonPath('data.skills.0.status', 'unassessed')->assertJsonPath('data.skills.0.score', null);
        $this->assertSame($path->id, $student->fresh()->career_path_id);
        $this->assertNull($other->fresh()->career_path_id);
        Http::assertNothingSent();
    }

    public function test_only_latest_own_graded_placement_for_current_goal_is_used(): void
    {
        [$student, $path, $skill] = $this->setupGoal();
        $unknown = Skill::factory()->create(['name' => 'TypeScript']);
        $path->skills()->attach($unknown, ['required_level' => 'beginner']);
        $quiz = Quiz::factory()->create(['type' => 'placement', 'career_path_id' => $path->id]);
        QuizAttempt::factory()->for($student)->for($quiz)->create(['skill_scores' => ['React' => 95], 'submitted_at' => now()->subDay()]);
        QuizAttempt::factory()->for($student)->for($quiz)->create(['skill_scores' => [$skill->id => 65], 'submitted_at' => now()->subHour()]);
        QuizAttempt::factory()->for($student)->for($quiz)->create(['status' => 'submitted', 'skill_scores' => ['React' => 100], 'submitted_at' => now()]);
        QuizAttempt::factory()->for($quiz)->create(['skill_scores' => ['React' => 100]]);
        QuizAttempt::factory()->for($student)->create(['skill_scores' => ['React' => 100]]);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.assessment', 'partial')
            ->assertJsonPath('data.student_level', 'beginner')->assertJsonPath('data.skills.0.score', 65)
            ->assertJsonPath('data.skills.0.status', 'missing')->assertJsonPath('data.skills.1.status', 'unassessed');
    }

    public function test_ai_only_receives_candidate_public_courses_and_nonidentifying_context(): void
    {
        [$student, $path, $skill] = $this->setupGoal();
        $free = $this->course($skill);
        $paid = $this->course($skill, ['price' => 20]);
        $draft = $this->course($skill, ['status' => 'draft']);
        $advanced = $this->course($skill, ['level' => 'advanced']);
        $owned = $this->course($skill);
        Enrollment::factory()->for($student)->for($owned)->create();
        $unapproved = $this->course($skill, ['instructor_id' => User::factory()->pendingInstructor()->create()->id]);
        $unrelated = Course::factory()->published()->free()->create();
        $this->fakeGemini([
            ['course_id' => $free->id, 'reason' => 'Learn React at beginner level.'],
            ['course_id' => $paid->id, 'reason' => 'Practice React at beginner level.'],
        ]);
        $this->postJson(self::URL)->assertOk()->assertJsonPath('data.source', 'ai')
            ->assertJsonPath('data.free.0.course.id', $free->id)->assertJsonPath('data.paid.0.course.id', $paid->id)
            ->assertJsonPath('data.paid.0.course.price', '20.00')->assertJsonPath('data.free.0.matching_skills.0', 'React')
            ->assertJsonPath('data.free.0.reason', 'Learn React at beginner level.');
        Http::assertSent(function ($request) use ($student, $free, $paid, $draft, $advanced, $owned, $unapproved, $unrelated) {
            $prompt = $request['contents'][0]['parts'][0]['text'];
            $data = json_decode(explode("Data:\n", $prompt, 2)[1], true);
            $ids = array_column($data['candidates'], 'id');

            return $request->hasHeader('x-goog-api-key', 'fake-testing-key')
                && $ids === [$free->id, $paid->id]
                && ! str_contains($prompt, $student->email) && ! str_contains($prompt, $student->name)
                && ! array_intersect($ids, [$draft->id, $advanced->id, $owned->id, $unapproved->id, $unrelated->id]);
        });
        $this->assertDatabaseHas('ai_sessions', ['user_id' => $student->id, 'type' => 'course_recommendations', 'status' => 'completed']);
    }

    public function test_no_candidates_and_tampered_inputs_do_not_call_ai(): void
    {
        $this->setupGoal();
        $this->postJson(self::URL, ['skill_scores' => ['React' => 100]])->assertUnprocessable();
        $this->postJson(self::URL)->assertOk()->assertJsonPath('data.source', 'none')->assertJsonCount(0, 'data.free')->assertJsonCount(0, 'data.paid');
        Http::assertNothingSent();
    }

    public function test_invalid_or_duplicate_ai_ids_are_rejected_without_exposing_provider_error(): void
    {
        [, , $skill] = $this->setupGoal();
        $course = $this->course($skill);
        $invalid = $this->course($skill, ['status' => 'draft']);
        $this->fakeGemini([['course_id' => $invalid->id, 'reason' => 'Fake result']]);
        $this->postJson(self::URL)->assertStatus(503)->assertJsonPath('message', 'AI recommendations are temporarily unavailable. Please try again.');
        $this->fakeGemini([['course_id' => $course->id, 'reason' => 'First'], ['course_id' => $course->id, 'reason' => 'Duplicate']]);
        $this->postJson(self::URL)->assertStatus(503);
        $this->assertDatabaseCount('ai_sessions', 0);
    }

    public function test_provider_failure_and_rate_limit_are_safe(): void
    {
        [, , $skill] = $this->setupGoal();
        $this->course($skill);
        Http::fake(['*' => Http::response(['error' => 'sensitive upstream response'], 429)]);
        for ($i = 0; $i < 3; $i++) {
            $this->postJson(self::URL)->assertStatus(503)->assertJsonPath('message', 'AI recommendations are temporarily unavailable. Please try again.');
        }
        $this->postJson(self::URL)->assertStatus(429);
        Http::assertSentCount(3);
        $this->assertDatabaseCount('ai_sessions', 0);
    }

    public function test_course_removed_during_ai_call_is_not_returned(): void
    {
        [, , $skill] = $this->setupGoal();
        $course = $this->course($skill);
        Http::fake(function () use ($course) {
            $course->update(['status' => 'draft']);

            return Http::response(['candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [['text' => json_encode(['recommendations' => [['course_id' => $course->id, 'reason' => 'React']]])]]]]]]);
        });
        $this->postJson(self::URL)->assertConflict();
        $this->assertDatabaseCount('ai_sessions', 0);
    }
}
