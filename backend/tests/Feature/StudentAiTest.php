<?php

namespace Tests\Feature;

use App\Models\AiSession;
use App\Models\CareerPath;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\Question;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Section;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentAiTest extends TestCase
{
    use RefreshDatabase;

    public function createApplication(): Application
    {
        $app = parent::createApplication();
        if ($app['config']->get('database.default') !== 'sqlite'
            || $app['config']->get('database.connections.sqlite.database') !== ':memory:'
            || ! in_array($app['config']->get('database.connections.sqlite.url'), [null, ''], true)) {
            throw new \RuntimeException('StudentAiTest requires isolated SQLite :memory: without a database URL.');
        }
        return $app;
    }

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.gemini.key' => 'test-only-key', 'services.gemini.model' => 'test-model',
            'services.gemini.base_url' => 'https://generativelanguage.googleapis.com/v1beta',
            'services.gemini.timeout' => 5]);
        Http::preventStrayRequests();
    }

    private function envelope(array $content): array
    {
        return ['candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [
            ['text' => json_encode($content, JSON_THROW_ON_ERROR)],
        ]]]]];
    }

    private function evaluation(int $id, float $score, string $suggestion = 'Example solution'): array
    {
        return ['question_id' => $id, 'awarded_marks' => $score, 'feedback' => 'Clear explanation.',
            'mistakes' => ['Missing one concept.'], 'suggested_answer' => $suggestion, 'revision_topics' => ['Review fundamentals.']];
    }

    private function course(User $student): array
    {
        $course = Course::factory()->published()->free()->create();
        $lesson = Lesson::factory()->create(['section_id' => Section::factory()->create(['course_id' => $course->id])->id,
            'content' => '<p>JavaScript closures retain access to lexical scope.</p>']);
        $enrollment = Enrollment::factory()->create(['user_id' => $student->id, 'course_id' => $course->id]);
        return [$course, $lesson, $enrollment];
    }

    private function written(Quiz $quiz, ?Skill $skill = null, float $marks = 5): Question
    {
        return Question::factory()->create(['quiz_id' => $quiz->id, 'created_by' => $quiz->created_by,
            'skill_id' => $skill?->id, 'type' => 'written', 'options' => null, 'correct_answer' => null,
            'grading_criteria' => 'Explain lexical scope and provide an example.', 'marks' => $marks]);
    }

    public function test_study_chat_uses_authorized_lesson_deduplicates_and_scopes_history(): void
    {
        $student = User::factory()->student()->create();
        [$course, $lesson] = $this->course($student);
        $other = User::factory()->student()->create();
        [$otherCourse, $otherLesson] = $this->course($other);
        $url = "/api/student/courses/{$course->id}/lessons/{$lesson->id}/study-chat";
        $payload = ['request_id' => (string) Str::uuid(), 'action' => 'ask', 'message' => 'What is lexical scope?'];
        $this->postJson($url, $payload)->assertUnauthorized();
        Sanctum::actingAs($student);
        $this->getJson("/api/student/courses/{$otherCourse->id}/lessons/{$otherLesson->id}/study-chat")->assertForbidden();
        $this->getJson("/api/student/courses/{$course->id}/lessons/{$otherLesson->id}/study-chat")->assertNotFound();
        $this->postJson($url, [...$payload, 'context' => 'untrusted supplied context'])->assertUnprocessable();
        $this->postJson($url, [...$payload, 'action' => 'unsupported'])->assertUnprocessable();
        $this->getJson($url)->assertOk()->assertJsonPath('available', true)->assertJsonPath('meta.total', 0);

        Http::fakeSequence()->push($this->envelope(['answer' => 'A closure remembers its lexical scope.', 'suggestions' => ['Give an example.']]))
            ->push($this->envelope(['answer' => 'An example uses a nested function.', 'suggestions' => []]));
        $first = $this->postJson($url, $payload)->assertOk()->assertJsonPath('data.answer', 'A closure remembers its lexical scope.')->json('data.id');
        $this->postJson($url, $payload)->assertOk()->assertJsonPath('data.id', $first);
        $this->postJson($url, [...$payload, 'message' => 'Changed message'])->assertConflict();
        $this->postJson($url, ['request_id' => (string) Str::uuid(), 'action' => 'examples'])->assertOk();
        Http::assertSentCount(2);
        Http::assertSent(fn (HttpRequest $request) => $request->hasHeader('x-goog-api-key', 'test-only-key')
            && str_contains($request['contents'][0]['parts'][0]['text'], 'JavaScript closures retain access to lexical scope.')
            && str_contains($request['contents'][0]['parts'][0]['text'], 'What is lexical scope?')
            && ! str_contains($request['contents'][0]['parts'][0]['text'], $student->email));
        $this->getJson($url)->assertOk()->assertJsonPath('meta.total', 2)->assertJsonPath('data.0.id', $first)
            ->assertJsonMissingPath('data.0.input')->assertJsonMissingPath('data.0.result');

        AiSession::create(['user_id' => $other->id, 'course_id' => $course->id, 'lesson_id' => $lesson->id,
            'type' => 'study_chat', 'status' => 'completed', 'input' => ['version' => 1, 'action' => 'ask', 'message' => 'Other'],
            'result' => ['answer' => 'Other answer', 'suggestions' => []]]);
        $this->deleteJson($url)->assertOk()->assertJsonPath('data.cleared', true);
        $this->getJson($url)->assertOk()->assertJsonPath('meta.total', 0);
        $this->assertDatabaseCount('ai_sessions', 1);
    }

    public function test_missing_configuration_and_malformed_study_response_do_not_create_fake_chat(): void
    {
        $student = User::factory()->student()->create();
        [$course, $lesson] = $this->course($student);
        $url = "/api/student/courses/{$course->id}/lessons/{$lesson->id}/study-chat";
        $data = ['request_id' => (string) Str::uuid(), 'action' => 'summarize'];
        Sanctum::actingAs($student);
        config(['services.gemini.key' => null]);
        $this->getJson($url)->assertOk()->assertJsonPath('available', false);
        $this->postJson($url, $data)->assertStatus(503);
        $this->assertDatabaseCount('ai_sessions', 0);

        config(['services.gemini.key' => 'test-only-key']);
        Http::fakeSequence()->push($this->envelope(['answer' => ['invalid'], 'suggestions' => []]));
        $this->postJson($url, $data)->assertStatus(502);
        $this->getJson($url)->assertOk()->assertJsonPath('meta.total', 0);
        $this->assertDatabaseHas('ai_sessions', ['user_id' => $student->id, 'status' => 'failed']);
    }

    public function test_course_written_grading_rejects_bad_score_and_then_finalizes_without_regrading(): void
    {
        $student = User::factory()->student()->create();
        [$course, $lesson] = $this->course($student);
        $quiz = Quiz::factory()->create(['course_id' => $course->id, 'lesson_id' => $lesson->id, 'type' => 'course',
            'created_by' => $course->instructor_id, 'passing_grade' => 60]);
        $mcq = Question::factory()->create(['quiz_id' => $quiz->id, 'created_by' => $quiz->created_by,
            'options' => ['A', 'B'], 'correct_answer' => ['A'], 'marks' => 3]);
        $written = $this->written($quiz);
        Sanctum::actingAs($student);
        $id = $this->postJson("/api/student/quizzes/{$quiz->id}/start")->assertOk()->json('data.id');
        $url = "/api/student/quizzes/attempts/{$id}";
        $this->postJson($url.'/grade')->assertConflict();
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'A'])->assertOk();
        $this->patchJson($url.'/answer', ['question_id' => $written->id, 'answer' => 'A nested function captures scope.'])->assertOk();
        $submitted = $this->postJson($url.'/submit')->assertOk()->assertJsonPath('data.status', 'submitted')
            ->assertJsonPath('data.score', null)->assertJsonPath('data.ai_grading.total', 1)->json('data.submitted_at');
        $this->postJson($url.'/grade', ['score' => 8])->assertUnprocessable();
        $written->update(['marks' => 99, 'grading_criteria' => 'Changed rubric.']);
        Http::fakeSequence()->push($this->envelope(['evaluations' => [$this->evaluation($written->id, 9)]]))
            ->push($this->envelope(['evaluations' => [$this->evaluation($written->id, 4)]]));
        $this->postJson($url.'/grade')->assertStatus(502);
        $this->getJson($url)->assertOk()->assertJsonPath('data.status', 'submitted')->assertJsonPath('data.score', null)
            ->assertJsonPath('data.ai_grading.status', 'failed')->assertJsonCount(0, 'data.review');
        $this->postJson($url.'/grade')->assertOk()->assertJsonPath('data.status', 'graded')
            ->assertJsonPath('data.score', 7)->assertJsonPath('data.total_marks', 8)->assertJsonPath('data.passed', true)
            ->assertJsonPath('data.submitted_at', $submitted)->assertJsonPath('data.ai_grading.evaluated', 1)
            ->assertJsonPath('data.review.0.earned_marks', 3)->assertJsonPath('data.review.1.earned_marks', 4)
            ->assertJsonPath('data.review.1.ai_feedback.suggested_answer', 'Example solution')
            ->assertJsonMissingPath('data.review.1.grading_criteria');
        $this->postJson($url.'/grade')->assertOk()->assertJsonPath('data.score', 7);
        Http::assertSentCount(2);
        Http::assertSent(fn (HttpRequest $request) =>
            str_contains($request['contents'][0]['parts'][0]['text'], 'Explain lexical scope and provide an example.')
            && ! str_contains($request['contents'][0]['parts'][0]['text'], 'Changed rubric.'));
        $base = "/api/student/courses/{$course->id}";
        $this->patchJson($base."/lessons/{$lesson->id}/progress", ['action' => 'complete'])->assertOk();
        $this->getJson($base.'/completion')->assertOk()->assertJsonPath('data.can_complete', true);
    }

    public function test_placement_batches_preserve_private_keys_and_update_skill_scores_only_from_actual_marks(): void
    {
        $path = CareerPath::factory()->create();
        $skill = Skill::factory()->create();
        $path->skills()->attach($skill->id);
        $student = User::factory()->student()->create(['career_path_id' => $path->id]);
        $quiz = Quiz::factory()->create(['type' => 'placement', 'career_path_id' => $path->id, 'passing_grade' => 60]);
        $questions = collect(range(1, 4))->map(fn () => $this->written($quiz, $skill, 2));
        Sanctum::actingAs($student);
        $id = $this->postJson("/api/student/placement/quizzes/{$quiz->id}/start")->assertOk()->json('data.id');
        $url = "/api/student/placement/attempts/{$id}";
        foreach ($questions as $question) {
            $this->patchJson($url.'/answer', ['question_id' => $question->id, 'answer' => 'My written answer.'])->assertOk();
        }
        $this->postJson($url.'/submit')->assertOk();
        Sanctum::actingAs(User::factory()->student()->create());
        $this->postJson($url.'/grade')->assertNotFound();
        Sanctum::actingAs($student);
        $this->postJson("/api/student/quizzes/attempts/{$id}/grade")->assertNotFound();

        $evaluations = $questions->map(fn (Question $question) => $this->evaluation($question->id, 1, 'PRIVATE_PLACEMENT_KEY'));
        Http::fakeSequence()->push($this->envelope(['evaluations' => $evaluations->take(3)->values()->all()]))
            ->push($this->envelope(['evaluations' => $evaluations->slice(3)->values()->all()]));
        $this->postJson($url.'/grade')->assertOk()->assertJsonPath('data.status', 'submitted')
            ->assertJsonPath('data.score', null)->assertJsonPath('data.ai_grading.evaluated', 3)->assertDontSee('PRIVATE_PLACEMENT_KEY');
        $this->postJson($url.'/grade')->assertOk()->assertJsonPath('data.status', 'graded')->assertJsonPath('data.score', 4)
            ->assertJsonPath('data.passed', false)->assertJsonPath('data.skill_scores.0.percentage', 50)
            ->assertJsonPath('data.skill_scores.0.evidence_status', 'assessed')->assertJsonPath('data.ai_grading.evaluated', 4)
            ->assertJsonMissingPath('data.review')->assertJsonMissingPath('data.ai_feedback')->assertDontSee('PRIVATE_PLACEMENT_KEY');
        Http::assertSentCount(2);
        $this->getJson('/api/student/progress')->assertOk()->assertJsonPath('data.assessment_score', 50);
        $this->assertCount(4, QuizAttempt::findOrFail($id)->ai_feedback['evaluations']);
    }

    public function test_revoked_course_during_provider_call_does_not_finalize_score(): void
    {
        $student = User::factory()->student()->create();
        [$course, $lesson, $enrollment] = $this->course($student);
        $quiz = Quiz::factory()->create(['course_id' => $course->id, 'lesson_id' => $lesson->id, 'type' => 'course']);
        $question = $this->written($quiz);
        Sanctum::actingAs($student);
        $id = $this->postJson("/api/student/quizzes/{$quiz->id}/start")->assertOk()->json('data.id');
        $url = "/api/student/quizzes/attempts/{$id}";
        $this->patchJson($url.'/answer', ['question_id' => $question->id, 'answer' => 'Written answer.'])->assertOk();
        $this->postJson($url.'/submit')->assertOk();
        Http::fake(function () use ($enrollment, $question) {
            $enrollment->update(['status' => 'revoked']);
            return Http::response($this->envelope(['evaluations' => [$this->evaluation($question->id, 5)]]));
        });
        $this->postJson($url.'/grade')->assertForbidden();
        $this->assertDatabaseHas('quiz_attempts', ['id' => $id, 'status' => 'submitted', 'score' => null]);
        $this->getJson($url)->assertForbidden();
    }
}
