<?php

namespace App\Models;

use App\Enums\SavedCourseType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SavedCourse extends Model
{
    use HasFactory;

    protected $fillable = ['user_id', 'course_id', 'type'];

    protected function casts(): array
    {
        return ['type' => SavedCourseType::class];
    }

    public function scopeCart(Builder $query): Builder
    {
        return $query->where('type', SavedCourseType::Cart);
    }

    public function scopeWishlist(Builder $query): Builder
    {
        return $query->where('type', SavedCourseType::Wishlist);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }
}
