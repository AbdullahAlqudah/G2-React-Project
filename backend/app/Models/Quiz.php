<?php

namespace App\Models;

use App\Enums\QuizType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Quiz extends Model
{
    use HasFactory;

    protected $fillable = ['course_id', 'lesson_id', 'career_path_id', 'created_by', 'title', 'instructions', 'type', 'duration_minutes', 'passing_grade', 'is_published'];

    protected function casts(): array
    {
        return ['type' => QuizType::class, 'passing_grade' => 'decimal:2', 'is_published' => 'boolean'];
    }

    public function scopePlacement(Builder $query): Builder
    {
        return $query->where('type', QuizType::Placement);
    }

    public function scopeCourse(Builder $query): Builder
    {
        return $query->where('type', QuizType::Course);
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function lesson(): BelongsTo
    {
        return $this->belongsTo(Lesson::class);
    }

    public function careerPath(): BelongsTo
    {
        return $this->belongsTo(CareerPath::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function questions(): HasMany
    {
        return $this->hasMany(Question::class);
    }

    public function attempts(): HasMany
    {
        return $this->hasMany(QuizAttempt::class);
    }
}
