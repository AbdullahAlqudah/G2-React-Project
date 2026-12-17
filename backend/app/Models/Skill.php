<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Skill extends Model
{
    use HasFactory;

    protected $fillable = ['name', 'description'];

    public function careerPaths(): BelongsToMany
    {
        return $this->belongsToMany(CareerPath::class, 'career_path_skill')->withPivot('required_level');
    }

    public function courses(): BelongsToMany
    {
        return $this->belongsToMany(Course::class, 'course_skill');
    }

    public function questions(): HasMany
    {
        return $this->hasMany(Question::class);
    }
}
