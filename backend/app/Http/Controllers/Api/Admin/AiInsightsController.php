<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\AiSessionStatus;
use App\Enums\AiSessionType;
use App\Http\Controllers\Controller;
use App\Models\AiSession;
use App\Services\AI\AdminInsightsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

class AiInsightsController extends Controller
{
    public function __construct(
        private AdminInsightsService $insights
    ) {}

    // Retrieve platform analytics without calling Gemini.
    public function metrics()
    {
        return response()->json([
            'data' => $this->insights->collectMetrics(),
        ]);
    }

    // Generate and save a new AI report.
    public function generate(Request $request)
    {
        $metrics = $this->insights->collectMetrics();

        $session = AiSession::create([
            'user_id' => $request->user()->id,

            'type' => AiSessionType::AdminInsights,

            'input' => $metrics,

            'status' => AiSessionStatus::InProgress,
        ]);

        try {
            $report = $this->insights->generateReport(
                $metrics
            );

            $session->update([
                'result' => $report,

                'status' => AiSessionStatus::Completed,
            ]);

            return response()->json([
                'message' => 'AI report generated successfully.',

                'data' => $session->refresh(),
            ], 201);

        } catch (Throwable $exception) {

            $session->update([
                'status' => AiSessionStatus::Failed,

                'result' => null,
            ]);

            Log::warning('Admin AI insights generation failed.', [
                'session_id' => $session->id,

                'exception_type' => get_class($exception),
            ]);

            return response()->json([
                'message' => 'Unable to generate AI report. Please try again later.',

                'session_id' => $session->id,
            ], 503);
        }
    }

    // Retrieve previously generated reports.
    public function index(Request $request)
    {
        $filters = $request->validate([
            'per_page' => [
                'nullable',
                'integer',
                'min:1',
                'max:50',
            ],
        ]);

        $reports = AiSession::query()
            ->where('user_id', $request->user()->id)
            ->where('type', AiSessionType::AdminInsights)
            ->select([
                'id',
                'type',
                'status',
                'created_at',
                'updated_at',
            ])
            ->latest('id')
            ->paginate($filters['per_page'] ?? 10)
            ->withQueryString();

        return response()->json($reports);
    }

    // Retrieve a specific AI report.
    public function show(Request $request, int $report)
    {
        $session = AiSession::query()
            ->where('user_id', $request->user()->id)
            ->where('type', AiSessionType::AdminInsights)
            ->findOrFail($report);

        return response()->json([
            'data' => $session,
        ]);
    }
}
