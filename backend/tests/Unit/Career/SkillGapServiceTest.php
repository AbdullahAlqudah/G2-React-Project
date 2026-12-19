<?php

namespace Tests\Unit\Career;

use App\Services\AI\SkillGapService;
use PHPUnit\Framework\TestCase;

class SkillGapServiceTest extends TestCase
{
    private SkillGapService $service;

    protected function setUp(): void
    {
        parent::setUp();

        $this->service = new SkillGapService;
    }

    public function test_it_normalizes_skill_names(): void
    {
        $this->assertSame(
            'react',
            $this->service->normalize('React.js')
        );

        $this->assertSame(
            'rest api',
            $this->service->normalize('RESTful APIs')
        );

        $this->assertSame(
            'javascript',
            $this->service->normalize('JS')
        );

        $this->assertSame(
            'php',
            $this->service->normalize('  PHP  ')
        );
    }

    public function test_it_calculates_partial_match(): void
    {
        $studentSkills = [
            'PHP',
            'Laravel',
            'MySQL',
            'RESTful APIs',
            'Git',
        ];

        $requiredSkills = [
            'PHP',
            'Laravel',
            'MySQL',
            'REST APIs',
            'Git',
            'Docker',
            'Redis',
            'Linux',
        ];

        $result = $this->service->compare(
            $studentSkills,
            $requiredSkills
        );

        $this->assertEquals(62.5, $result['match_score']);
        $this->assertEquals(8, $result['total_required_skills']);
        $this->assertEquals(5, $result['matched_count']);
        $this->assertEquals(3, $result['missing_count']);

        $this->assertEquals(
            ['Docker', 'Redis', 'Linux'],
            $result['missing_skills']
        );
    }

    public function test_it_calculates_full_match(): void
    {
        $result = $this->service->compare(
            ['PHP', 'Laravel'],
            ['PHP', 'Laravel']
        );

        $this->assertEquals(100, $result['match_score']);
        $this->assertEquals(2, $result['matched_count']);
        $this->assertEmpty($result['missing_skills']);
    }

    public function test_it_calculates_zero_match(): void
    {
        $result = $this->service->compare(
            ['HTML', 'CSS'],
            ['PHP', 'Laravel']
        );

        $this->assertEquals(0, $result['match_score']);
        $this->assertEquals(0, $result['matched_count']);
        $this->assertEquals(2, $result['missing_count']);
    }

    public function test_it_ignores_duplicate_skills(): void
    {
        $result = $this->service->compare(
            ['PHP', 'php', 'PHP', 'Laravel'],
            ['PHP', 'PHP', 'Laravel']
        );

        $this->assertEquals(100, $result['match_score']);
        $this->assertEquals(2, $result['matched_count']);
        $this->assertEquals(2, $result['total_required_skills']);
    }

    public function test_it_handles_empty_required_skills(): void
    {
        $result = $this->service->compare(
            ['PHP', 'Laravel'],
            []
        );

        $this->assertNull($result['match_score']);
        $this->assertEquals(0, $result['total_required_skills']);
        $this->assertEquals(0, $result['matched_count']);
        $this->assertEquals(0, $result['missing_count']);
    }

    public function test_it_handles_empty_student_skills(): void
    {
        $result = $this->service->compare(
            [],
            ['PHP', 'Laravel']
        );

        $this->assertEquals(0, $result['match_score']);
        $this->assertEquals(2, $result['missing_count']);
    }

    public function test_it_identifies_additional_skills(): void
    {
        $result = $this->service->compare(
            ['PHP', 'Laravel', 'React.js', 'Git'],
            ['PHP', 'Laravel']
        );

        $this->assertEquals(
            ['React.js', 'Git'],
            $result['additional_skills']
        );
    }

    public function test_it_separates_required_and_preferred_skills(): void
    {
        $result = $this->service->compareWithJobDescription(
            ['PHP', 'Laravel', 'AWS'],
            [
                'job_title' => 'Backend Developer',
                'required_skills' => [
                    'PHP',
                    'Laravel',
                    'Docker',
                    'Redis',
                ],
                'preferred_skills' => [
                    'AWS',
                    'CI/CD',
                ],
            ]
        );

        $this->assertEquals(50, $result['match_score']);

        $this->assertEquals(
            50,
            $result['preferred_skills_analysis']['match_score']
        );

        $this->assertEquals(
            ['Docker', 'Redis'],
            $result['missing_skills']
        );

        $this->assertEquals(
            ['CI/CD'],
            $result['preferred_skills_analysis']['missing_skills']
        );
    }
}
