<?php

namespace App\Http\Controllers\Api\Instructor;

use App\Enums\QuizType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Instructor\SaveQuizRequest;
use App\Http\Resources\Instructor\QuizResource;
use App\Models\CareerPath;
use App\Models\Course;
use App\Models\Question;
use App\Models\Quiz;
use App\Services\Instructor\QuestionData;
use App\Services\Instructor\QuizService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class QuizController extends Controller
{
    public function __construct(private readonly QuizService $quizzes) {}

    public function index(Request $request)
    {
        $filters = $request->validate([
            'course_id' => ['nullable', 'integer'],
            'type' => ['nullable', Rule::enum(QuizType::class)],
        ]);

        return QuizResource::collection(Quiz::query()->where('created_by', $request->user()->id)
            ->where(fn ($query) => $query->whereNull('course_id')->orWhereHas('course'))
            ->when($filters['course_id'] ?? null, fn ($query, $id) => $query->where('course_id', $id))
            ->when($filters['type'] ?? null, fn ($query, $type) => $query->where('type', $type))
            ->withCount('questions')->withSum('questions', 'marks')->latest('id')->paginate(15)->withQueryString());
    }

    public function show(Request $request, Quiz $quiz)
    {
        $this->quizzes->owned($request->user(), $quiz);

        return $this->resource($quiz);
    }

    public function store(SaveQuizRequest $request)
    {
        return $this->resource($this->quizzes->save($request->user(), $request->validated()))->response()->setStatusCode(201);
    }

    public function update(SaveQuizRequest $request, Quiz $quiz)
    {
        return $this->resource($this->quizzes->save($request->user(), $request->validated(), $quiz));
    }

    public function destroy(Request $request, Quiz $quiz)
    {
        $this->quizzes->editDraft($request->user(), $quiz, function (Quiz $draft): void {
            abort_if($draft->attempts()->exists(), 409, 'A quiz with student attempts cannot be deleted.');
            abort_if(
                $draft->course_id &&
                Course::findOrFail($draft->course_id)
                    ->enrollments()->exists(),
                409,
                'Cannot delete quizzes from a course with student enrollments.'
            );
            $draft->delete();
        });

        return response()->noContent();
    }

    public function status(Request $request, Quiz $quiz, string $action)
    {
        return $this->resource($this->quizzes->publish($request->user(), $quiz, $action === 'publish'));
    }

    public function careerPaths()
    {
        return ['data' => CareerPath::query()->orderBy('title')->get(['id', 'title'])];
    }

    public function bank(Request $request)
    {
        $filters = $request->validate(['search' => ['nullable', 'string', 'max:255'], 'skill_id' => ['nullable', 'integer']]);

        return Question::query()->where('created_by', $request->user()->id)->whereNull('quiz_id')
            ->when($filters['search'] ?? null, fn ($query, $text) => $query->where('question', 'like', "%{$text}%"))
            ->when($filters['skill_id'] ?? null, fn ($query, $id) => $query->where('skill_id', $id))
            ->latest('id')->paginate(15)->withQueryString();
    }

    public function storeBank(Request $request)
    {
        $data = QuestionData::validate($request->all());
        $question = Question::create([...$data, 'created_by' => $request->user()->id, 'is_ai_generated' => false]);

        return response()->json(['data' => $question], 201);
    }

    public function updateBank(Request $request, Question $question)
    {
        $this->authorizeBank($request, $question);
        $question->update(QuestionData::validate($request->all()));

        return ['data' => $question];
    }

    public function deleteBank(Request $request, Question $question)
    {
        $this->authorizeBank($request, $question);
        $question->delete();

        return response()->noContent();
    }

    public function storeQuestion(Request $request, Quiz $quiz)
    {
        $this->quizzes->owned($request->user(), $quiz);
        $data = QuestionData::validate($request->all());
        $question = $this->quizzes->editDraft($request->user(), $quiz, function (Quiz $draft) use ($data, $request): Question {
            $this->validatePlacement($draft, $data);

            return $draft->questions()->create([...$data, 'created_by' => $request->user()->id, 'is_ai_generated' => false]);
        });

        return response()->json(['data' => $question], 201);
    }

    public function updateQuestion(Request $request, Quiz $quiz, Question $question)
    {
        $this->quizzes->owned($request->user(), $quiz);
        abort_unless($quiz->id === $question->quiz_id, 404);
        $data = QuestionData::validate($request->all());

        return ['data' => $this->quizzes->editDraft($request->user(), $quiz, function (Quiz $draft) use ($question, $data): Question {
            $question = $draft->questions()->findOrFail($question->id);
            $this->validatePlacement($draft, $data);
            $question->update($data);

            return $question;
        })];
    }

    public function deleteQuestion(Request $request, Quiz $quiz, Question $question)
    {
        $this->quizzes->editDraft($request->user(), $quiz, fn (Quiz $draft) => $draft->questions()->findOrFail($question->id)->delete());

        return response()->noContent();
    }

    public function copyQuestion(Request $request, Quiz $quiz)
    {
        $data = $request->validate(['question_id' => ['required', 'integer']]);
        $question = Question::findOrFail($data['question_id']);
        $this->authorizeBank($request, $question);

        return $this->quizzes->editDraft($request->user(), $quiz, function (Quiz $draft) use ($question) {
            $this->validatePlacement($draft, ['skill_id' => $question->skill_id]);
            $copy = $question->replicate();
            $copy->quiz()->associate($draft)->save();

            return response()->json(['data' => $copy], 201);
        });
    }

    private function resource(Quiz $quiz): QuizResource
    {
        return new QuizResource($quiz->load(['questions' => fn ($query) => $query->orderBy('id')]));
    }

    private function authorizeBank(Request $request, Question $question): void
    {
        abort_unless($question->created_by === $request->user()->id && $question->quiz_id === null, 403);
    }

    private function validatePlacement(Quiz $quiz, array $question): void
    {
        if ($quiz->type === QuizType::Placement && ! $question['skill_id']) {
            throw ValidationException::withMessages(['skill_id' => 'Select a skill for this placement question.']);
        }
    }
}
