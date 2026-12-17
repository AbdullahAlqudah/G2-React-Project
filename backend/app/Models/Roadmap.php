<?php

namespace App\Models;

use App\Enums\RoadmapStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Roadmap extends Model
{
    use HasFactory;

    protected $fillable = ['user_id', 'career_path_id', 'ai_session_id', 'title', 'steps', 'status'];

    protected function casts(): array
    {
        return ['steps' => 'array', 'status' => RoadmapStatus::class];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function careerPath(): BelongsTo
    {
        return $this->belongsTo(CareerPath::class);
    }

    public function aiSession(): BelongsTo
    {
        return $this->belongsTo(AiSession::class);
    }
}
