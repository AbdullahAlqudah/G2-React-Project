<?php

namespace App\Http\Resources\Marketplace;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CartResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'items' => $this['items']->map(fn ($item) => [
                'course_id' => $item['course_id'],
                'course' => $item['course'] ? new CourseCardResource($item['course']) : null,
                'status' => $item['status'],
            ]),
            'total' => $this['total'],
            'currency' => $this['currency'],
            'ready_for_checkout' => $this['ready_for_checkout'],
        ];
    }
}
