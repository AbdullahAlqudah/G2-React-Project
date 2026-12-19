<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\CourseListingRequest;
use App\Http\Resources\Marketplace\CourseCardResource;
use App\Services\Marketplace\CourseCatalogService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CourseListingController extends Controller
{
    public function index(CourseListingRequest $request, CourseCatalogService $catalog): AnonymousResourceCollection
    {
        return CourseCardResource::collection($catalog->listing($request->validated()))
            ->additional(['filters' => $catalog->filterOptions()]);
    }
}
