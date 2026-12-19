<?php

namespace App\Http\Controllers\Api\Student;

use App\Enums\AiSessionType;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Student\AnalyzeCvRequest;
use App\Http\Requests\Student\AnalyzeJobDescriptionRequest;
use App\Models\CareerPath;
use App\Services\AI\CareerAnalysisService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class CareerAnalysisController extends Controller
{
    public function __construct(
        private CareerAnalysisService $service
    ) {}

    public function analyzeCareerPath(
        AnalyzeCvRequest $request
    ): JsonResponse {
        $user = $request->user();

        if (! $this->hasCv($user)) {
            return $this->missingCvResponse();
        }

        $careerPath = CareerPath::findOrFail(
            $request->validated('career_path_id')
        );

        try {
            $session = $this->service->analyzeCareerPath(
                $user,
                $careerPath
            );

            return response()->json([
                'success' => true,
                'message' => 'Career analysis completed.',
                'data' => $session,
            ], 201);

        } catch (RuntimeException $e) {
            return $this->analysisFailedResponse();
        }
    }

    public function analyzeJobDescription(
        AnalyzeJobDescriptionRequest $request
    ): JsonResponse {
        $user = $request->user();

        if (! $this->hasCv($user)) {
            return $this->missingCvResponse();
        }

        try {
            $session = $this->service->analyzeJobDescription(
                $user,
                $request->validated('job_description')
            );

            return response()->json([
                'success' => true,
                'message' => 'Job analysis completed.',
                'data' => $session,
            ], 201);

        } catch (RuntimeException $e) {
            return $this->analysisFailedResponse();
        }
    }

    public function index(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()->role === UserRole::Student,
            403
        );

        $sessions = $request->user()
            ->aiSessions()
            ->where('type', AiSessionType::SkillGap->value)
             ->whereIn('input->target_type', [
    'career_path',
    'job_description',
])
            ->latest('id')
            ->paginate(10);

        return response()->json([
            'success' => true,
            'data' => $sessions,
        ]);
    }

    public function show(
        Request $request,
        int $id
    ): JsonResponse {
        abort_unless(
            $request->user()->role === UserRole::Student,
            403
        );

        $session = $request->user()
            ->aiSessions()
            ->where('type', AiSessionType::SkillGap->value)
            ->whereIn('input->target_type', [
    'career_path',
    'job_description',
])
            ->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $session,
        ]);
    }

    private function hasCv($user): bool
    {
        return $user->cv_path
            && Storage::disk('local')->exists($user->cv_path);
    }

    private function missingCvResponse(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Please upload your CV first.',
        ], 422);
    }

    private function analysisFailedResponse(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Analysis failed. Please try again later.',
        ], 503);
    }
}
