<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\InstructorProfileRequest;
use App\Http\Resources\Marketplace\InstructorProfileResource;
use App\Services\Marketplace\InstructorProfileService;

class InstructorProfileController extends Controller
{
    public function show(InstructorProfileRequest $request, string $instructorId, InstructorProfileService $profiles): InstructorProfileResource
    {
        abort_if(strlen($instructorId) > 19 || ! preg_match('/^[1-9][0-9]*$/', $instructorId) || (strlen($instructorId) === 19 && strcmp($instructorId, '9223372036854775807') > 0), 404);

        return new InstructorProfileResource($profiles->show($instructorId, (int) $request->validated('page', 1)));
    }
}
