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

    public function test_ranking_keeps_the_best_candidates_across_query_batches(): void
    {
        [, $path, $skill] = $this->setupGoal();
        $second = Skill::factory()->create(['name' => 'HTML']);
        $path->skills()->attach($second, ['required_level' => 'beginner']);

        $first = $this->course($skill);
        $early = Course::factory()->published()->free()->count(250)->create([
            'level' => 'beginner',
            'instructor_id' => $first->instructor_id,
            'category_id' => $first->category_id,
        ]);
        foreach ($early as $course) {
            $course->skills()->attach($skill);
        }

        $best = $this->course($skill);
        $best->skills()->attach($second);
        $paid = $this->course($skill, ['price' => 20]);

        $this->fakeGemini([
            ['course_id' => $best->id, 'reason' => 'Practice React and HTML.'],
            ['course_id' => $paid->id, 'reason' => 'Practice React.'],
        ]);
        $this->postJson(self::URL)->assertOk()
            ->assertJsonPath('data.free.0.course.id', $best->id)
            ->assertJsonPath('data.paid.0.course.id', $paid->id);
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

    public function test_dev5_placement_and_dev4_cv_gap_are_combined_without_inventing_scores(): void
    {
        [$student, $path, $react] = $this->setupGoal();
        $student->update(['cv_path' => 'cvs/local-test.pdf']);
        $html = Skill::factory()->create(['name' => 'HTML']);
        $css = Skill::factory()->create(['name' => 'CSS']);
        $git = Skill::factory()->create(['name' => 'Git']);
        $path->skills()->attach([$html->id => ['required_level' => 'beginner'],
            $css->id => ['required_level' => 'beginner'], $git->id => ['required_level' => 'beginner']]);
        Sanctum::actingAs($student->fresh());
        $quiz = Quiz::factory()->create(['type' => 'placement', 'career_path_id' => $path->id]);
        $snapshot = [['_attempt' => ['type' => 'placement', 'version' => 1, 'career_path_id' => $path->id]]];
        QuizAttempt::factory()->for($student)->for($quiz)->create(['question_snapshot' => $snapshot, 'skill_scores' => [
            ['skill_id' => $react->id, 'percentage' => 40, 'evidence_status' => 'assessed'],
            ['skill_id' => $html->id, 'percentage' => 90, 'evidence_status' => 'assessed'],
            ['skill_id' => $css->id, 'percentage' => null, 'evidence_status' => 'unverified'],
        ]]);
        $student->aiSessions()->create([
            'type' => 'skill_gap', 'status' => 'completed', 'career_path_id' => $path->id,
            'input' => ['target_type' => 'career_path', 'career_path_id' => $path->id],
            'result' => ['cv_analysis' => ['technical_skills' => ['React', 'Git'], 'summary' => 'private CV text'],
                'skill_gap' => ['target_type' => 'career_path', 'career_path_id' => $path->id,
                    'matched_skills' => ['React', 'Git'], 'missing_skills' => ['HTML', 'CSS']]],
        ]);
        $reactCourse = $this->course($react);
        $htmlCourse = $this->course($html);
        $cssCourse = $this->course($css);
        $gitCourse = $this->course($git);
        $this->fakeGemini([['course_id' => $reactCourse->id, 'reason' => 'Practice React'],
            ['course_id' => $cssCourse->id, 'reason' => 'Learn CSS']]);
        $this->postJson(self::URL)->assertOk()->assertJsonPath('data.context.skills.0.cv_evidence', 'missing')
            ->assertJsonPath('data.context.skills.0.score', null)
            ->assertJsonPath('data.context.skills.1.cv_evidence', 'reported')
            ->assertJsonPath('data.context.skills.1.score', null)
            ->assertJsonPath('data.context.skills.2.status', 'met')
            ->assertJsonPath('data.context.skills.3.status', 'missing')
            ->assertJsonPath('data.context.skills.3.score', 40)
            ->assertJsonPath('data.free.0.course.id', $reactCourse->id);
        Http::assertSent(function ($request) use ($reactCourse, $cssCourse, $gitCourse, $htmlCourse) {
            $prompt = $request['contents'][0]['parts'][0]['text'];
            $data = json_decode(explode("Data:\n", $prompt, 2)[1], true);

            return array_column($data['candidates'], 'id') === [$reactCourse->id, $cssCourse->id, $gitCourse->id]
                && ! str_contains($prompt, 'private CV text')
                && ! in_array($htmlCourse->id, array_column($data['candidates'], 'id'));
        });
    }

    public function test_arabic_recommendation_preserves_canonical_skills(): void
    {
        [$student, , $skill] = $this->setupGoal();
        $course = $this->course($skill);
        $this->postJson(self::URL, ['locale' => 'fr'])->assertJsonValidationErrors('locale');
        Http::assertNothingSent();

        $this->fakeGemini([['course_id' => $course->id, 'reason' => 'تدرّب على React.']]);
        $this->postJson(self::URL, ['locale' => 'ar'])->assertOk()
            ->assertJsonPath('data.locale', 'ar')
            ->assertJsonPath('data.free.0.matching_skills', ['React']);
        Http::assertSent(fn ($request) => str_contains($request['contents'][0]['parts'][0]['text'], 'short Arabic reasons'));
        $this->assertSame('ar', $student->aiSessions()->sole()->input['locale']);
    }
}
