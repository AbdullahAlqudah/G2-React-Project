<?php

namespace App\Http\Controllers\Api\Student;

use App\Enums\AiSessionType;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Student\StartMockInterviewRequest;
use App\Http\Requests\Student\SubmitInterviewAnswerRequest;
use App\Http\Resources\MockInterviewResource;
use App\Models\CareerPath;
use App\Services\AI\MockInterviewService;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class MockInterviewController extends Controller
{
    public function __construct(
        private MockInterviewService $service
    ) {}

    public function store(
        StartMockInterviewRequest $request
    ): JsonResponse {
        $data = $request->validated();

        $careerPath = CareerPath::findOrFail(
            $data['career_path_id']
        );

        try {
            $session = $this->service->start(
                $request->user(),
                $careerPath,
                $data
            );

            return response()->json([
                'success' => true,
                'message' => 'Interview started successfully.',
                'data' => new MockInterviewResource($session),
            ], 201);

        } catch (RuntimeException $e) {
            return $this->aiFailedResponse();
        }
    }

    public function index(Request $request)
    {
        $this->authorizeStudent($request);

        $sessions = $request->user()
            ->aiSessions()
            ->where(
                'type',
                AiSessionType::MockInterview->value
            )
            ->latest('id')
            ->paginate(10);

        return MockInterviewResource::collection($sessions)
            ->additional([
                'success' => true,
            ]);
    }

    public function show(
        Request $request,
        int $id
    ): JsonResponse {
        $this->authorizeStudent($request);

        $session = $this->service->findSession(
            $request->user(),
            $id
        );

        return response()->json([
            'success' => true,
            'data' => new MockInterviewResource($session),
        ]);
    }

    public function answer(
        SubmitInterviewAnswerRequest $request,
        int $id
    ): JsonResponse {
        $session = $this->service->submitAnswer(
            $request->user(),
            $id,
            (int) $request->validated('question_id'),
            $request->validated('answer')
        );

        return response()->json([
            'success' => true,
            'message' => 'Answer submitted successfully.',
            'data' => new MockInterviewResource($session),
        ]);
    }

    public function finish(
        Request $request,
        int $id
    ): JsonResponse {
        $this->authorizeStudent($request);

        $request->validate([
            'consent' => ['required', 'accepted'],
        ]);

        // Check ownership before AI error handling.

        $this->service->findSession(
            $request->user(),
            $id
        );

        try {
            $session = $this->service->finish(
                $request->user(),
                $id
            );

            return response()->json([
                'success' => true,
                'message' => 'Interview completed successfully.',
                'data' => new MockInterviewResource($session),
            ]);

        } catch (
            ModelNotFoundException $e
        ) {
            throw $e;
        } catch (RuntimeException $e) {
            return $this->aiFailedResponse();
        }
    }

    private function authorizeStudent(Request $request): void
    {
        abort_unless(
            $request->user()->role === UserRole::Student,
            403
        );
    }

    private function aiFailedResponse(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'AI service unavailable. Please try again.',
        ], 503);
    }
}
