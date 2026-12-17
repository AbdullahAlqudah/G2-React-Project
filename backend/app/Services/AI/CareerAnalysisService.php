<?php

namespace App\Services\AI;

use App\Enums\AiSessionStatus;
use App\Enums\AiSessionType;
use App\Models\AiSession;
use App\Models\CareerPath;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Throwable;

class CareerAnalysisService
{
    public function __construct(
        private CvAnalysisService $cvAnalysis,
        private JobDescriptionAnalysisService $jobAnalysis,
        private SkillGapService $skillGap
    ) {}

    public function analyzeCareerPath(
        User $user,
        CareerPath $careerPath
    ): AiSession {
        $session = AiSession::create([
            'user_id' => $user->id,
            'career_path_id' => $careerPath->id,
            'type' => AiSessionType::SkillGap,
            'status' => AiSessionStatus::InProgress,
            'input' => [
                'target_type' => 'career_path',
                'career_path_id' => $careerPath->id,
            ],
        ]);

        try {
            $cv = $this->cvAnalysis->analyze($user);

            $gap = $this->skillGap->compareWithCareerPath(
                $cv['analysis']['technical_skills'],
                $careerPath
            );

            $session->update([
                'status' => AiSessionStatus::Completed,
                'result' => [
                    'cv_analysis' => $cv['analysis'],
                    'skill_gap' => $gap,
                    'models' => [
                        'cv_analysis' => $cv['model'],
                    ],
                ],
            ]);

            return $session->refresh();

        } catch (Throwable $e) {
            $this->markFailed($session);

            throw $e;
        }
    }

    public function analyzeJobDescription(
        User $user,
        string $jobDescription
    ): AiSession {
        $session = AiSession::create([
            'user_id' => $user->id,
            'career_path_id' => $user->career_path_id,
            'type' => AiSessionType::SkillGap,
            'status' => AiSessionStatus::InProgress,
            'input' => [
                'target_type' => 'job_description',
            ],
        ]);

        try {
            $cv = $this->cvAnalysis->analyze($user);

            $job = $this->jobAnalysis->analyze(
                $jobDescription
            );

            $gap = $this->skillGap
                ->compareWithJobDescription(
                    $cv['analysis']['technical_skills'],
                    $job['analysis']
                );

            $session->update([
                'status' => AiSessionStatus::Completed,
                'result' => [
                    'cv_analysis' => $cv['analysis'],
                    'job_analysis' => $job['analysis'],
                    'skill_gap' => $gap,
                    'models' => [
                        'cv_analysis' => $cv['model'],
                        'job_analysis' => $job['model'],
                    ],
                ],
            ]);

            return $session->refresh();

        } catch (Throwable $e) {
            $this->markFailed($session);

            throw $e;
        }
    }

    private function markFailed(AiSession $session): void
    {
        $session->update([
            'status' => AiSessionStatus::Failed,
            'result' => [
                'error' => 'Career analysis failed.',
            ],
        ]);

        Log::warning('Career analysis failed.', [
            'session_id' => $session->id,
            'user_id' => $session->user_id,
        ]);
    }
}
