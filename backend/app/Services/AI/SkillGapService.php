<?php

namespace App\Services\AI;

use App\Models\CareerPath;

class SkillGapService
{
    private const ALIASES = [
        'restful apis' => 'rest api',
        'rest apis' => 'rest api',
        'restful api' => 'rest api',
        'react.js' => 'react',
        'reactjs' => 'react',
        'node.js' => 'nodejs',
        'js' => 'javascript',
        'ts' => 'typescript',
        'html5' => 'html',
        'css3' => 'css',
        'laravel 12' => 'laravel',
        'laravel 13' => 'laravel',
        'amazon web services' => 'aws',
        'object oriented programming' => 'oop',
        'object-oriented programming' => 'oop',
        'structured query language' => 'sql',
        'tailwind css' => 'tailwind',
    ];

    public function normalize(string $skill): string
    {
        $skill = mb_strtolower(trim($skill));

        $skill = preg_replace('/\s+/u', ' ', $skill);

        return self::ALIASES[$skill] ?? $skill;
    }

    private function prepareSkills(array $skills): array
    {
        $prepared = [];

        foreach ($skills as $skill) {
            if (! is_string($skill)) {
                continue;
            }

            $normalized = $this->normalize($skill);

            if ($normalized === '') {
                continue;
            }

            $prepared[$normalized] ??= trim($skill);
        }

        return $prepared;
    }

    public function compare(
        array $studentSkills,
        array $requiredSkills
    ): array {
        $student = $this->prepareSkills($studentSkills);

        $required = $this->prepareSkills($requiredSkills);

        $matched = [];
        $missing = [];
        $additional = [];

        foreach ($required as $key => $skill) {
            if (isset($student[$key])) {
                $matched[] = $skill;
            } else {
                $missing[] = $skill;
            }
        }

        foreach ($student as $key => $skill) {
            if (! isset($required[$key])) {
                $additional[] = $skill;
            }
        }

        $total = count($required);

        $score = $total > 0
            ? round(count($matched) / $total * 100, 2)
            : null;

        return [
            'match_score' => $score,
            'total_required_skills' => $total,
            'matched_count' => count($matched),
            'missing_count' => count($missing),
            'matched_skills' => $matched,
            'missing_skills' => $missing,
            'additional_skills' => $additional,
        ];
    }

    public function compareWithCareerPath(
        array $studentSkills,
        CareerPath $careerPath
    ): array {
        $careerPath->loadMissing('skills');

        $requiredSkills = $careerPath->skills
            ->pluck('name')
            ->toArray();

        return [
            'target_type' => 'career_path',
            'career_path_id' => $careerPath->id,
            'target_title' => $careerPath->title,

            ...$this->compare(
                $studentSkills,
                $requiredSkills
            ),
        ];
    }

    public function compareWithJobDescription(
        array $studentSkills,
        array $jobAnalysis
    ): array {
        return [
            'target_type' => 'job_description',
            'target_title' => $jobAnalysis['job_title'] ?? '',

            ...$this->compare(
                $studentSkills,
                $jobAnalysis['required_skills'] ?? []
            ),

            'preferred_skills_analysis' => $this->compare(
                $studentSkills,
                $jobAnalysis['preferred_skills'] ?? []
            ),
        ];
    }
}
