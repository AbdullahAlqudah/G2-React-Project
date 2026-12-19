<?php

namespace App\Http\Resources\Marketplace;

use App\Services\Learning\InstructorContentAccess;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EnrollmentStatusResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'course_id' => $this->course_id,
            'status' => $this->status->value,
            'can_learn' => $this->course !== null && app(InstructorContentAccess::class)
                ->eligibleEnrollment($request->user(), $this->course)?->id === $this->id,
        ];
    }
}
