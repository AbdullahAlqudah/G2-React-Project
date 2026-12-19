<?php

namespace App\Http\Resources\Marketplace;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class CourseCardResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'level' => $this->level->value,
            'price' => $this->price,
            'rating' => $this->rating === null ? null : round((float) $this->rating, 1),
            'thumbnail_url' => $this->thumbnail ? Storage::disk('public')->url($this->thumbnail) : null,
            'category' => $this->category->only(['id', 'name']),
            'instructor' => $this->instructor->only(['id', 'name']),
        ];
    }
}
