<?php

namespace Tests\Feature\Marketplace;

use App\Models\CareerPath;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Roadmap;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RoadmapTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/marketplace/roadmap';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.gemini.key' => 'fake-key',
            'services.gemini.model' => 'fake-model',
            'services.gemini.models' => ['fake-model'],
        ]);
        Http::preventStrayRequests();
    }

    private function goal(): array
    {
        $path = CareerPath::factory()->create(['title' => 'Frontend Developer']);
        $html = Skill::factory()->create(['name' => 'HTML']);
        $react = Skill::factory()->create(['name' => 'React']);
        $path->skills()->attach([$html->id => ['required_level' => 'beginner'], $react->id => ['required_level' => 'intermediate']]);
        $student = User::factory()->student()->create(['career_path_id' => $path->id]);
        Sanctum::actingAs($student);

        return [$student, $path, $html, $react];
    }

    private function course(Skill $skill, array $attributes = []): Course
    {
        $course = Course::factory()->published()->create(['level' => 'beginner', 'price' => 0, ...$attributes]);
        $course->skills()->attach($skill);

        return $course;
    }

    private function step(Skill $skill, array $courses = [], array $before = []): array
    {
        return ['skill_id' => $skill->id, 'description' => 'Practice '.$skill->name.' fundamentals.', 'estimated_days' => 5, 'prerequisite_skill_ids' => $before, 'course_ids' => $courses];
    }

    private function response(array $steps)
    {
        return Http::response(['candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [['text' => json_encode(['steps' => $steps])]]]]]]);
    }

    public function test_only_active_verified_students_and_no_tampered_inputs(): void
    {
        $this->getJson(self::URL)->assertUnauthorized();
        $this->postJson(self::URL)->assertUnauthorized();
        foreach ([User::factory()->admin()->create(), User::factory()->approvedInstructor()->create(), User::factory()->unverified()->create(), User::factory()->create(['status' => 'blocked'])] as $user) {
            Sanctum::actingAs($user);
            $this->getJson(self::URL)->assertForbidden();
            $this->postJson(self::URL)->assertForbidden();
        }
        Sanctum::actingAs(User::factory()->student()->create());
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.roadmap', null)->assertJsonPath('data.context.career_path', null);
        $this->postJson(self::URL)->assertConflict();
        $this->postJson(self::URL, ['user_id' => 1])->assertUnprocessable();
        Http::assertNothingSent();
    }

    public function test_generation_saves_ordered_steps_and_only_own_plan_is_visible(): void
    {
        [$student, $path, $html, $react] = $this->goal();
        $free = $this->course($html);
        $paid = $this->course($react, ['price' => 30, 'level' => 'intermediate']);
        $draft = $this->course($react, ['status' => 'draft']);
        $advanced = $this->course($react, ['level' => 'advanced']);
        $revoked = $this->course($react);
        Enrollment::factory()->for($student)->for($revoked)->create(['status' => 'revoked']);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.roadmap', null);
        Http::fake(['*' => $this->response([$this->step($html, [$free->id]), $this->step($react, [$paid->id], [$html->id])])]);
        $res = $this->postJson(self::URL)->assertCreated()->assertJsonPath('data.roadmap.steps.0.status', 'pending')
            ->assertJsonPath('data.roadmap.steps.1.position', 2)
            ->assertJsonPath('data.roadmap.steps.1.prerequisite_skill_ids.0', $html->id)
            ->assertJsonPath('data.roadmap.steps.1.courses.0.course.id', $paid->id)
            ->assertJsonPath('data.roadmap.assessment', 'not_assessed');
        $id = $res->json('data.roadmap.id');
        $this->assertDatabaseHas('roadmaps', ['id' => $id, 'user_id' => $student->id, 'status' => 'active']);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.roadmap.id', $id)->assertJsonCount(2, 'data.roadmap.steps');
        Http::assertSent(function ($request) use ($student, $free, $paid, $draft, $advanced, $revoked) {
            $prompt = $request['contents'][0]['parts'][0]['text'];
            $data = json_decode(explode("Data:\n", $prompt, 2)[1], true);
            $ids = array_merge(...array_map(fn ($skill) => array_column($skill['courses'], 'id'), $data['skills']));

            return $ids === [$free->id, $paid->id] && ! array_intersect($ids, [$draft->id, $advanced->id, $revoked->id])
                && ! str_contains($prompt, $student->email) && ! str_contains($prompt, $student->name);
        });
        Sanctum::actingAs(User::factory()->student()->create(['career_path_id' => $path->id]));
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.roadmap', null);
    }

    public function test_regeneration_archives_only_active_same_goal_and_failure_preserves_plan(): void
    {
        [$student, $path, $html, $react] = $this->goal();
        $legacy = Roadmap::factory()->for($student)->create(['career_path_id' => $path->id]);
        $completed = Roadmap::factory()->for($student)->create(['career_path_id' => $path->id, 'status' => 'completed']);
        $otherGoal = Roadmap::factory()->for($student)->create(['career_path_id' => CareerPath::factory()->create()->id]);
        $otherUser = Roadmap::factory()->create(['career_path_id' => $path->id]);
        $this->getJson(self::URL)->assertJsonPath('data.roadmap', null);
        $steps = [$this->step($html), $this->step($react)];
        Http::fake(['*' => Http::sequence()->pushResponse($this->response($steps))->push(['error' => 'secret upstream error'], 500)->pushResponse($this->response($steps))]);
        $first = $this->postJson(self::URL)->assertCreated()->json('data.roadmap.id');
        $this->postJson(self::URL)->assertStatus(503)->assertJsonPath('message', 'AI roadmap is temporarily unavailable. Please try again.');
        $this->getJson(self::URL)->assertJsonPath('data.roadmap.id', $first);
        $second = $this->postJson(self::URL)->assertCreated()->json('data.roadmap.id');
        $this->assertNotSame($first, $second);
        foreach ([$legacy->id, $first] as $id) {
            $this->assertDatabaseHas('roadmaps', ['id' => $id, 'status' => 'archived']);
        }
        foreach ([$otherGoal->id, $otherUser->id, $second] as $id) {
            $this->assertDatabaseHas('roadmaps', ['id' => $id, 'status' => 'active']);
        }
        $this->assertDatabaseHas('roadmaps', ['id' => $completed->id, 'status' => 'completed']);
        $this->assertDatabaseCount('ai_sessions', 2);
    }

    public function test_invalid_coverage_forward_dependencies_and_wrong_courses_rejected(): void
    {
        [,, $html, $react] = $this->goal();
        $course = $this->course($html);
        $sequence = Http::sequence();
        foreach (
            [
                [$this->step($html), $this->step($html)],
                [$this->step($html, [], [$react->id]), $this->step($react)],
                [$this->step($html), $this->step($react, [$course->id])],
            ] as $steps
        ) {
            $sequence->pushResponse($this->response($steps));
        }
        Http::fake(['*' => $sequence]);
        for ($i = 0; $i < 3; $i++) {
            $this->postJson(self::URL)->assertStatus(503);
        }
        $this->postJson(self::URL)->assertStatus(429);
        $this->assertDatabaseCount('roadmaps', 0);
        $this->assertDatabaseCount('ai_sessions', 0);
    }

    public function test_only_unmet_or_unassessed_skills_and_no_candidate_supported(): void
    {
        [$student, $path, $html, $react] = $this->goal();
        $quiz = Quiz::factory()->create(['type' => 'placement', 'career_path_id' => $path->id]);
        QuizAttempt::factory()->for($student)->for($quiz)->create(['skill_scores' => ['HTML' => 100, 'React' => 50]]);
        Http::fake(['*' => $this->response([$this->step($react)])]);
        $this->postJson(self::URL)->assertCreated()->assertJsonCount(1, 'data.roadmap.steps')
            ->assertJsonPath('data.roadmap.steps.0.skill_id', $react->id)->assertJsonCount(0, 'data.roadmap.steps.0.courses');
        QuizAttempt::factory()->for($student)->for($quiz)->create(['skill_scores' => ['HTML' => 100, 'React' => 100], 'submitted_at' => now()->addMinute()]);
        $this->postJson(self::URL)->assertConflict();
        Http::assertSentCount(1);
    }

    public function test_course_unpublished_after_generation_is_redacted(): void
    {
        [,, $html, $react] = $this->goal();
        $course = $this->course($html);
        Http::fake(['*' => $this->response([$this->step($html, [$course->id]), $this->step($react)])]);
        $this->postJson(self::URL)->assertCreated();
        $course->update(['status' => 'draft']);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.roadmap.steps.0.courses.0.course', null);
    }

    public function test_changed_catalog_during_generation_does_not_save_stale_plan(): void
    {
        [,, $html, $react] = $this->goal();
        $course = $this->course($html);
        Http::fake(function () use ($course, $html, $react) {
            $course->update(['status' => 'draft']);

            return $this->response([$this->step($html, [$course->id]), $this->step($react)]);
        });
        $this->postJson(self::URL)->assertConflict();
        $this->assertDatabaseCount('roadmaps', 0);
    }

    public function test_marketplace_and_student_roadmap_share_multi_course_progress(): void
    {
        [$student, $path, $html, $react] = $this->goal();

        $path->skills()->updateExistingPivot(
            $html->id,
            ['required_level' => 'intermediate']
        );

        $first = $this->course($html);
        $second = $this->course($html, ['level' => 'intermediate']);
        Http::fake(['*' => $this->response([$this->step($html, [$first->id, $second->id]), $this->step($react)])]);
        $id = $this->postJson(self::URL)->assertCreated()->assertJsonPath('data.roadmap.steps.0.status', 'pending')->json('data.roadmap.id');
        $studentView = $this->getJson('/api/student/roadmaps')->assertOk()
            ->assertJsonPath('data.0.steps.0.can_update', false)->assertJsonPath('data.0.steps.0.status', 'pending')->json('data.0');
        $this->patchJson("/api/student/roadmaps/{$id}/steps/0", [
            'step_key' => $studentView['steps'][0]['key'],
            'expected_status' => 'pending',
            'status' => 'completed',
        ])->assertUnprocessable();
        Enrollment::factory()->for($student)->for($first)->create(['status' => 'completed', 'completed_at' => now()]);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.roadmap.steps.0.status', 'in_progress');
        $active = Enrollment::factory()->for($student)->for($second)->create(['status' => 'active']);
        $this->getJson('/api/student/roadmaps')->assertOk()->assertJsonPath('data.0.steps.0.course_id', $second->id)
            ->assertJsonPath('data.0.steps.0.status', 'in_progress');
        $active->update(['status' => 'completed', 'completed_at' => now()]);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.roadmap.steps.0.status', 'completed');
        $this->getJson('/api/student/roadmaps')->assertOk()->assertJsonPath('data.0.steps.0.status', 'completed')
            ->assertJsonPath('data.0.percentage', 50);
        $active->update(['status' => 'revoked']);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.roadmap.steps.0.status', 'in_progress');
    }

    public function test_arabic_roadmap_persists_locale(): void
    {
        [, , $html, $react] = $this->goal();
        $this->postJson(self::URL, ['locale' => 'fr'])->assertJsonValidationErrors('locale');
        Http::assertNothingSent();
        $steps = [$this->step($html), $this->step($react)];
        $steps[0]['description'] = 'تدرّب على HTML.';
        $steps[1]['description'] = 'أنشئ تطبيقًا باستخدام React.';
        Http::fake(['*' => $this->response($steps)]);
        $this->postJson(self::URL, ['locale' => 'ar'])->assertCreated()
            ->assertJsonPath('data.roadmap.locale', 'ar')
            ->assertJsonPath('data.roadmap.steps.0.skill_id', $html->id);
        $this->getJson(self::URL)->assertJsonPath('data.roadmap.locale', 'ar')
            ->assertJsonPath('data.roadmap.steps.1.description', $steps[1]['description']);
    }
}
