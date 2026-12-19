<?php

namespace App\Http\Resources\Instructor;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LessonResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'section_id' => $this->section_id,
            'title' => $this->title,
            'content' => $this->content,
            'position' => $this->position,
            'duration_seconds' => $this->duration_seconds,
            'is_preview' => $this->is_preview,
            'video_url' => $this->video_path ? route('instructor-content.asset', [$this->id, 'video']) : null,
            'materials' => collect($this->materials ?? [])->values()->map(fn (array $material, int $index) => [
                'id' => $material['id'] ?? "legacy-{$index}",
                'kind' => $material['kind'] ?? 'resource',
                'name' => $material['name'] ?? 'Learning material',
                'url' => isset($material['id']) ? route('instructor-content.asset', [$this->id, $material['id']]) : null,
            ])->all(),
        ];
    }
}
