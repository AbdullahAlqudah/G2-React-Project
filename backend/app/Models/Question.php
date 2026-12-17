<?php

namespace App\Models;

use App\Enums\Difficulty;
use App\Enums\QuestionType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Question extends Model
{
    use HasFactory;

    protected $fillable = ['quiz_id', 'skill_id', 'created_by', 'question', 'type', 'options', 'correct_answer', 'grading_criteria', 'explanation', 'marks', 'difficulty', 'is_ai_generated'];

    protected function casts(): array
    {
        return ['options' => 'array', 'correct_answer' => 'array', 'marks' => 'decimal:2', 'type' => QuestionType::class, 'difficulty' => Difficulty::class, 'is_ai_generated' => 'boolean'];
    }

    public function quiz(): BelongsTo
    {
        return $this->belongsTo(Quiz::class);
    }

    public function skill(): BelongsTo
    {
        return $this->belongsTo(Skill::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
