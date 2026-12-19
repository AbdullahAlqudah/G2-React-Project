<?php

namespace Tests\Feature;

use App\Models\CareerPath;
use App\Models\Question;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentPlacementTest extends TestCase
{
    use RefreshDatabase;

    public function createApplication(): Application
    {
        $app = parent::createApplication();
        if ($app['config']->get('database.default') !== 'sqlite'
            || $app['config']->get('database.connections.sqlite.database') !== ':memory:'
            || ! in_array($app['config']->get('database.connections.sqlite.url'), [null, ''], true)) {
            throw new \RuntimeException('StudentPlacementTest requires SQLite :memory: without a database URL.');
        }
        return $app;
    }

    private function fixture(bool $written = false): array
    {
        $path = CareerPath::factory()->create();
        $skillA = Skill::factory()->create();
        $skillB = Skill::factory()->create();
        $skillC = Skill::factory()->create();
        $path->skills()->attach([
            $skillA->id => ['required_level' => 'beginner'],
            $skillB->id => ['required_level' => 'intermediate'],
            $skillC->id => ['required_level' => 'advanced'],
        ]);
        $student = User::factory()->student()->create(['career_path_id' => $path->id]);
        $quiz = Quiz::factory()->create(['type' => 'placement', 'career_path_id' => $path->id,
            'duration_minutes' => 10, 'passing_grade' => 60]);
        $mcq = Question::factory()->create(['quiz_id' => $quiz->id, 'created_by' => $quiz->created_by,
            'skill_id' => $skillA->id, 'marks' => 3, 'options' => ['A', 'B'], 'correct_answer' => ['A']]);
        $tf = Question::factory()->create(['quiz_id' => $quiz->id, 'created_by' => $quiz->created_by,
            'skill_id' => $skillB->id, 'marks' => 2, 'type' => 'true_false', 'options' => [true, false], 'correct_answer' => [false]]);
        $wr = $written ? Question::factory()->create(['quiz_id' => $quiz->id, 'created_by' => $quiz->created_by,
            'skill_id' => $skillA->id, 'type' => 'written', 'marks' => 5, 'options' => null,
            'correct_answer' => null, 'grading_criteria' => 'Explain with an example.']) : null;
        return [$student, $quiz, $path, $skillA, $skillB, $skillC, $mcq, $tf, $wr];
    }

    private function endpoint(int $id): string { return "/api/student/placement/attempts/{$id}"; }

    public function test_overview_reads_goal_skills_and_alternate_path_without_mutating_goal(): void
    {
        [$student, $quiz, $path] = $this->fixture();
        Quiz::factory()->create(['type' => 'placement', 'career_path_id' => $path->id, 'is_published' => false]);
        Sanctum::actingAs($student);
        $this->getJson('/api/student/placement')->assertOk()->assertJsonPath('data.career_goal_id', $path->id)
            ->assertJsonPath('data.selected_path.id', $path->id)->assertJsonCount(3, 'data.selected_path.skills')
            ->assertJsonCount(1, 'data.quizzes')->assertJsonPath('data.quizzes.0.id', $quiz->id)
            ->assertJsonPath('data.quizzes.0.questions_count', 2);
        $other = CareerPath::factory()->create();
        $this->getJson('/api/student/placement?career_path_id='.$other->id)->assertOk()
            ->assertJsonPath('data.selected_path.id', $other->id)->assertJsonCount(0, 'data.quizzes');
        $this->assertSame($path->id, $student->refresh()->career_path_id);
    }

    public function test_start_saves_private_snapshot_answers_grade_skill_scores_history_and_retake(): void
    {
        [$student, $quiz, $path, $skillA, $skillB, $skillC, $mcq, $tf] = $this->fixture();
        Sanctum::actingAs($student);
        $start = "/api/student/placement/quizzes/{$quiz->id}/start";
        $result = $this->postJson($start)->assertOk()->assertJsonCount(2, 'data.questions')
            ->assertJsonPath('data.status', 'started')->assertJsonPath('data.total_marks', 5)
            ->assertJsonMissingPath('data.questions.0.correct_answer')
            ->assertJsonMissingPath('data.questions.0.grading_criteria')
            ->assertJsonMissingPath('data.questions.0.explanation')
            ->assertJsonMissingPath('data.questions.0._attempt');
        $id = $result->json('data.id');
        $attempt = QuizAttempt::findOrFail($id);
        $this->assertSame(['A'], $attempt->question_snapshot[0]['correct_answer']);
        $this->postJson($start)->assertOk()->assertJsonPath('data.id', $id);
        $this->assertDatabaseCount('quiz_attempts', 1);
        $url = $this->endpoint($id);
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'A'])->assertOk()
            ->assertJsonPath('data.answers.0.answer', 'A');
        $this->patchJson($url.'/answer', ['question_id' => $tf->id, 'answer' => false])->assertOk()
            ->assertJsonPath('data.answers.1.answer', false);

        // Instructor edits after start must not affect marks, answer keys or pass threshold for this attempt.
        $quiz->update(['is_published' => false, 'passing_grade' => 100, 'duration_minutes' => 1]);
        $mcq->update(['correct_answer' => ['B'], 'marks' => 99]);
        $this->getJson($url)->assertOk()->assertJsonPath('data.passing_grade', 60);
        $submitted = $this->postJson($url.'/submit')->assertOk()
            ->assertJsonPath('data.status', 'graded')->assertJsonPath('data.score', 5)->assertJsonPath('data.total_marks', 5)
            ->assertJsonPath('data.percentage', 100)->assertJsonPath('data.passed', true)
            ->assertJsonCount(0, 'data.questions')->assertJsonCount(0, 'data.answers');
        $scores = collect($submitted->json('data.skill_scores'))->keyBy('skill_id');
        $this->assertEquals(100, $scores[$skillA->id]['percentage']);
        $this->assertEquals(100, $scores[$skillB->id]['percentage']);
        $this->assertNull($scores[$skillC->id]['percentage']);
        $this->assertSame('unverified', $scores[$skillC->id]['evidence_status']);
        $this->postJson($url.'/submit')->assertOk()->assertJsonPath('data.score', 5);
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'B'])->assertConflict();
        $this->getJson('/api/student/placement/attempts')->assertOk()->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $id)->assertJsonMissingPath('data.0.question_snapshot');
        $this->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('data.statistics.average_quiz_score', 100);
        $quiz->update(['is_published' => true]);
        $second = $this->postJson($start)->assertOk()->json('data.id');
        $this->assertNotSame($id, $second);
    }

    public function test_invalid_answers_and_foreign_attempts_are_rejected(): void
    {
        [$student, $quiz, $path, $a, $b, $c, $mcq, $tf] = $this->fixture();
        $start = "/api/student/placement/quizzes/{$quiz->id}/start";
        $this->postJson($start)->assertUnauthorized();
        Sanctum::actingAs($student);
        $id = $this->postJson($start)->assertOk()->json('data.id');
        $url = $this->endpoint($id);
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'invalid'])->assertUnprocessable();
        $this->patchJson($url.'/answer', ['question_id' => $tf->id, 'answer' => 'false'])->assertUnprocessable();
        $this->patchJson($url.'/answer', ['question_id' => 999999, 'answer' => 'A'])->assertUnprocessable();
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'A', 'score' => 5])->assertUnprocessable();
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'A'])->assertOk();
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => null])->assertOk()->assertJsonCount(0, 'data.answers');
        Sanctum::actingAs(User::factory()->student()->create());
        $this->getJson($url)->assertNotFound();
        $this->postJson($url.'/submit')->assertNotFound();
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'A'])->assertNotFound();
        $this->getJson('/api/student/placement/attempts')->assertOk()->assertJsonPath('meta.total', 0);
    }

    public function test_expired_attempt_ignores_late_answer_and_finalizes_only_saved_answers(): void
    {
        [$student, $quiz, $path, $a, $b, $c, $mcq, $tf] = $this->fixture();
        Sanctum::actingAs($student);
        $id = $this->postJson("/api/student/placement/quizzes/{$quiz->id}/start")->assertOk()->json('data.id');
        $url = $this->endpoint($id);
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'A'])->assertOk();
        $this->travel(11)->minutes();
        $this->getJson($url)->assertOk()->assertJsonPath('data.expired', true);
        $this->patchJson($url.'/answer', ['question_id' => $tf->id, 'answer' => false])->assertOk()
            ->assertJsonPath('data.status', 'graded')->assertJsonPath('data.score', 3)
            ->assertJsonPath('data.percentage', 60)->assertJsonPath('data.passed', true);
        $this->assertCount(1, QuizAttempt::findOrFail($id)->answers);
        $this->travelBack();
    }

    public function test_written_answer_stays_pending_without_fake_score(): void
    {
        [$student, $quiz, $path, $a, $b, $c, $mcq, $tf, $written] = $this->fixture(true);
        Sanctum::actingAs($student);
        $id = $this->postJson("/api/student/placement/quizzes/{$quiz->id}/start")->assertOk()->json('data.id');
        $url = $this->endpoint($id);
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'A'])->assertOk();
        $this->patchJson($url.'/answer', ['question_id' => $written->id, 'answer' => 'A valid written example.'])->assertOk();
        $result = $this->postJson($url.'/submit')->assertOk()->assertJsonPath('data.status', 'submitted')
            ->assertJsonPath('data.score', null)->assertJsonPath('data.passed', null)->assertJsonPath('data.total_marks', 10);
        $scores = collect($result->json('data.skill_scores'))->keyBy('skill_id');
        $this->assertSame('pending_grading', $scores[$a->id]['evidence_status']);
        $this->assertNull($scores[$a->id]['percentage']);
        $this->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('data.statistics.average_quiz_score', null);
    }

    public function test_unpublished_and_unrelated_skills_cannot_start_new_attempt(): void
    {
        [$student, $quiz, $path, $a, $b, $c, $mcq] = $this->fixture();
        Sanctum::actingAs($student);
        $url = "/api/student/placement/quizzes/{$quiz->id}/start";
        $quiz->update(['is_published' => false]);
        $this->postJson($url)->assertNotFound();
        $quiz->update(['is_published' => true]);
        $mcq->update(['skill_id' => Skill::factory()->create()->id]);
        $this->postJson($url)->assertUnprocessable();
        $this->assertDatabaseCount('quiz_attempts', 0);
    }
}
