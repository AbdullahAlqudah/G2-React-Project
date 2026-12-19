<?php

namespace App\Services\Student;

use App\Enums\QuestionType;
use Illuminate\Validation\ValidationException;

class AttemptGrader
{
    public const MAX_QUESTIONS = 200;
    public const MAX_TOTAL_CENTS = 99999999; // quiz_attempts.total_marks decimal(8,2)

    public function validateSnapshot(array $questions): void
    {
        if (count($questions) < 1 || count($questions) > self::MAX_QUESTIONS) {
            throw ValidationException::withMessages(['quiz' => 'A quiz must contain 1–200 questions.']);
        }
        $ids = [];
        $total = 0;
        foreach ($questions as $question) {
            $type = $question['type'] ?? null;
            $id = (int) ($question['id'] ?? 0);
            $marks = $question['marks'] ?? null;
            if ($id < 1 || isset($ids[$id]) || ! is_numeric($marks)
                || ! is_finite((float) $marks) || (float) $marks <= 0
                || (float) $marks > 999999.99
                || abs((float) $marks * 100 - round((float) $marks * 100)) > 0.00001
                || ! in_array($type, array_map(fn (QuestionType $case) => $case->value, QuestionType::cases()), true)) {
                throw ValidationException::withMessages(['quiz' => 'The quiz contains invalid question metadata.']);
            }
            $ids[$id] = true;
            $total += $this->cents($marks);
            if ($type === 'mcq' && (! is_array($question['options'] ?? null)
                || ! is_string($question['correct_answer'][0] ?? null)
                || ! in_array($question['correct_answer'][0], $question['options'], true))) {
                throw ValidationException::withMessages(['quiz' => 'A multiple-choice question has an invalid answer key.']);
            }
            if ($type === 'true_false' && ! is_bool($question['correct_answer'][0] ?? null)) {
                throw ValidationException::withMessages(['quiz' => 'A true/false question has an invalid answer key.']);
            }
            if ($type === 'written' && trim((string) ($question['grading_criteria'] ?? '')) === '') {
                throw ValidationException::withMessages(['quiz' => 'A written question has no grading criteria.']);
            }
        }
        if ($total > self::MAX_TOTAL_CENTS) {
            throw ValidationException::withMessages(['quiz' => 'Total quiz marks exceed the supported limit.']);
        }
    }

    public function normalizeAnswer(array $question, mixed $answer): string|bool|null
    {
        if ($answer === null || (is_string($answer) && trim($answer) === '')) {
            return null; // Explicitly clear an answer. Unanswered means no evidence.
        }

        $valid = match ($question['type']) {
            'mcq' => is_string($answer) && in_array($answer, $question['options'] ?? [], true),
            'true_false' => is_bool($answer),
            'written' => is_string($answer) && mb_strlen($answer) <= 5000,
            default => false,
        };
        if (! $valid) {
            throw ValidationException::withMessages(['answer' => 'Choose a valid answer for this question.']);
        }
        return $answer;
    }

    public function totalMarks(array $questions): float
    {
        return array_sum(array_map(fn (array $question) => $this->cents($question['marks']), $questions)) / 100;
    }

    public function grade(array $questions, array $answers, array $requiredSkills = [], array $writtenAwards = []): array
    {
        $byId = [];
        foreach ($answers as $row) {
            $byId[(int) $row['question_id']] = $row['answer'];
        }
        $skills = [];
        foreach ($requiredSkills as $skill) {
            $id = (int) $skill['skill_id'];
            $skills[$id] = [...$skill, 'earned_cents' => 0, 'total_cents' => 0,
                'question_count' => 0, 'answered_count' => 0, 'pending_written_count' => 0];
        }
        $earned = 0;
        $total = 0;
        $pending = 0;
        $items = [];
        foreach ($questions as $question) {
            $id = (int) $question['id'];
            $skillId = (int) ($question['skill_id'] ?? 0);
            $answer = $byId[$id] ?? null;
            $answered = $answer !== null;
            $marks = $this->cents($question['marks']);
            $written = $question['type'] === 'written';
            $hasAward = $written && $answered && array_key_exists($id, $writtenAwards);
            $writtenPending = $written && $answered && ! $hasAward;
            if ($hasAward) {
                $award = $writtenAwards[$id];
                if (! is_numeric($award) || ! is_finite((float) $award) || $award < 0
                    || $this->cents($award) > $marks || abs((float) $award * 100 - round((float) $award * 100)) > 0.00001) {
                    throw ValidationException::withMessages(['grade' => 'Invalid written score.']);
                }
                $awarded = $this->cents($award);
            } else {
                $awarded = ! $written && $answered && $answer === ($question['correct_answer'][0] ?? null) ? $marks : 0;
            }

            $earned += $awarded;
            $total += $marks;
            $pending += (int) $writtenPending;
            if ($skillId > 0) {
                $skills[$skillId] ??= ['skill_id' => $skillId, 'name' => null, 'required_level' => null,
                    'earned_cents' => 0, 'total_cents' => 0, 'question_count' => 0,
                    'answered_count' => 0, 'pending_written_count' => 0];
                $skills[$skillId]['earned_cents'] += $awarded;
                $skills[$skillId]['total_cents'] += $marks;
                $skills[$skillId]['question_count']++;
                $skills[$skillId]['answered_count'] += (int) $answered;
                $skills[$skillId]['pending_written_count'] += (int) $writtenPending;
            }
            $items[] = ['question_id' => $id, 'answered' => $answered, 'earned_marks' => $writtenPending ? null : $awarded / 100,
                'total_marks' => $marks / 100, 'pending_written' => $writtenPending];
        }

        $skillScores = array_values(array_map(function (array $skill): array {
            $status = $skill['pending_written_count'] > 0 ? 'pending_grading'
                : ($skill['answered_count'] > 0 ? 'assessed' : 'unverified');
            return [
                'skill_id' => $skill['skill_id'], 'name' => $skill['name'], 'required_level' => $skill['required_level'],
                'question_count' => $skill['question_count'], 'answered_count' => $skill['answered_count'],
                'total_marks' => $skill['total_cents'] / 100,
                'earned_marks' => $status === 'pending_grading' ? null : $skill['earned_cents'] / 100,
                'percentage' => $status === 'assessed' && $skill['total_cents'] > 0
                    ? round($skill['earned_cents'] / $skill['total_cents'] * 100, 2) : null,
                'evidence_status' => $status,
                'pending_written_count' => $skill['pending_written_count'],
            ];
        }, $skills));

        return [
            'score' => $pending ? null : $earned / 100,
            'total_marks' => $total / 100,
            'percentage' => $pending || $total === 0 ? null : round($earned / $total * 100, 2),
            'pending_written_count' => $pending,
            'skill_scores' => $skillScores,
            'items' => $items,
        ];
    }

    private function cents(mixed $marks): int
    {
        return (int) round((float) $marks * 100);
    }
}
