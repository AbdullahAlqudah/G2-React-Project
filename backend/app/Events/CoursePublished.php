<?php

namespace App\Events;

use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;

class CoursePublished implements ShouldDispatchAfterCommit
{
    public function __construct(public readonly int $courseId) {}
}
