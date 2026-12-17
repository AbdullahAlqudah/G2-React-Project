<?php

namespace Database\Factories;

use App\Models\Course;
use App\Models\Enrollment;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Enrollment> */
class EnrollmentFactory extends Factory
{
    protected $model = Enrollment::class;

    public function definition(): array
    {
        return ['user_id' => User::factory(), 'course_id' => Course::factory(), 'order_item_id' => null, 'last_lesson_id' => null, 'status' => 'active', 'completed_at' => null, 'certificate_code' => null, 'certificate_issued_at' => null];
    }
}
