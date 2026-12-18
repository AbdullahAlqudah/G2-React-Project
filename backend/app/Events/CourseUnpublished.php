<?php

namespace App\Events;

use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;

class CourseUnpublished implements ShouldDispatchAfterCommit
{
    public function __construct(public readonly int $courseId) {}
}
