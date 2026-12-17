<?php

namespace Database\Factories;

use App\Models\Order;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Order> */
class OrderFactory extends Factory
{
    protected $model = Order::class;

    public function definition(): array
    {
        return ['user_id' => User::factory(), 'total' => fake()->randomFloat(2, 10, 300), 'currency' => 'USD', 'status' => fake()->randomElement(['pending', 'paid', 'failed', 'cancelled', 'refunded']), 'stripe_session_id' => null, 'stripe_payment_intent_id' => null, 'paid_at' => null];
    }
}
