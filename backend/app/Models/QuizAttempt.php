<?php

namespace App\Models;

use App\Enums\QuizAttemptStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QuizAttempt extends Model
{
    use HasFactory;

    protected $fillable = ['user_id', 'quiz_id', 'question_snapshot', 'answers', 'skill_scores', 'ai_feedback', 'score', 'total_marks', 'passed', 'status', 'started_at', 'submitted_at'];

    protected function casts(): array
    {
        return ['question_snapshot' => 'array', 'answers' => 'array', 'skill_scores' => 'array', 'ai_feedback' => 'array', 'score' => 'decimal:2', 'total_marks' => 'decimal:2', 'passed' => 'boolean', 'status' => QuizAttemptStatus::class, 'started_at' => 'datetime', 'submitted_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function quiz(): BelongsTo
    {
        return $this->belongsTo(Quiz::class);
    }
}
