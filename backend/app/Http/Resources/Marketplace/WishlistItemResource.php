<?php

namespace App\Http\Resources\Marketplace;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class WishlistItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'course_id' => $this['course_id'],
            'course' => $this['course'] ? new CourseCardResource($this['course']) : null,
            'status' => $this->resource['course']
    ? 'available'
    : 'unavailable',
        ];
    }
}
