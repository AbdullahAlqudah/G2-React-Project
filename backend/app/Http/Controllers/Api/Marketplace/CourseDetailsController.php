<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Resources\Marketplace\CourseDetailsResource;
use App\Services\Marketplace\CourseDetailsService;

class CourseDetailsController extends Controller
{
    public function show(string $courseId, CourseDetailsService $details): CourseDetailsResource
    {
        // Keep missing and unavailable courses indistinguishable to the public.
        abort_if(strlen($courseId) > 19 || ! preg_match('/^[1-9][0-9]*$/', $courseId) || (strlen($courseId) === 19 && strcmp($courseId, '9223372036854775807') > 0), 404);

        return new CourseDetailsResource($details->show($courseId));
    }
}
