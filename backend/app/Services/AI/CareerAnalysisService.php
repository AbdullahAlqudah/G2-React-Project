<?php

namespace App\Services\AI;

use App\Enums\AiSessionStatus;
use App\Enums\AiSessionType;
use App\Models\AiSession;
use App\Models\CareerPath;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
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
            $cv = $this->cvEvidence($user);
            if ($cv === null) {
                $result = [
                    'analysis_mode' => 'general',
                    'target' => [
                        'title' => $careerPath->title,
                        'summary' => $careerPath->description,
                        'required_skills' => $careerPath->skills()->orderBy('name')->pluck('name')->all(),
                    ],
                ];
            } else {
                $result = [
                    'analysis_mode' => 'personalized',
                    'cv_analysis' => $cv['analysis'],
                    'skill_gap' => $this->skillGap->compareWithCareerPath($cv['analysis']['technical_skills'], $careerPath),
                    'models' => ['cv_analysis' => $cv['model']],
                ];
            }

            $session->update(['status' => AiSessionStatus::Completed, 'result' => $result]);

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
            $cv = $this->cvEvidence($user);
            $job = $this->jobAnalysis->analyze($jobDescription);
            $result = [
                'analysis_mode' => $cv === null ? 'general' : 'personalized',
                'job_analysis' => $job['analysis'],
                'models' => ['job_analysis' => $job['model']],
            ];

            if ($cv !== null) {
                $result['cv_analysis'] = $cv['analysis'];
                $result['skill_gap'] = $this->skillGap->compareWithJobDescription(
                    $cv['analysis']['technical_skills'], $job['analysis']
                );
                $result['models']['cv_analysis'] = $cv['model'];
            }

            $session->update(['status' => AiSessionStatus::Completed, 'result' => $result]);

            return $session->refresh();

        } catch (Throwable $e) {
            $this->markFailed($session);

            throw $e;
        }
    }

    private function cvEvidence(User $user): ?array
    {
        if (! $user->cv_path || ! Storage::disk('local')->exists($user->cv_path)) {
            return null;
        }

        $cv = $this->cvAnalysis->analyze($user);

        return array_filter($cv['analysis']['technical_skills'], fn (string $skill) => trim($skill) !== '')
            ? $cv : null;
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
