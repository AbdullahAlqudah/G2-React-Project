<?php

namespace App\Http\Resources\Marketplace;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PurchaseOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $session = (string) $this->stripe_session_id;
        $source = match (true) {
            str_starts_with($session, 'dev_fixture_') => 'development_fixture',
            str_starts_with($session, 'cs_test_') => 'stripe_test',
            default => 'unspecified',
        };

        return [
            'id' => $this->id,
            'status' => $this->status->value,
            'total' => $this->total,
            'currency' => $this->currency,
            'created_at' => $this->created_at?->toIso8601String(),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'source' => $source,
            'items' => $this->items->map(fn ($item) => [
                'id' => $item->id,
                'price' => $item->price,
                'course' => $item->course ? ['id' => $item->course->id, 'title' => $item->course->title] : null,
            ]),
        ];
    }
}
