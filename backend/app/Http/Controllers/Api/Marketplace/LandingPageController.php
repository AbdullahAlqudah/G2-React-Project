<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\LandingPageRequest;
use App\Http\Resources\Marketplace\LandingPageResource;
use App\Services\Marketplace\LandingPageService;

class LandingPageController extends Controller
{
    public function index(LandingPageRequest $request, LandingPageService $service): LandingPageResource
    {
        $categoryId = $request->validated('category_id');

        return new LandingPageResource(
            $service->getLandingPage($categoryId === null ? null : (int) $categoryId)
        );
    }
}
