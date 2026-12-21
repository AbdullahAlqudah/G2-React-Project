<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    private function registration(array $changes = []): array
    {
        return array_merge([
            'name' => 'Test Learner',
            'email' => 'Learner@example.test',
            'password' => 'ExamplePass42',
            'password_confirmation' => 'ExamplePass42',
            'role' => 'student',
        ], $changes);
    }

    public static function roles(): array
    {
        return [['student', null], ['instructor', 'pending']];
    }

    #[DataProvider('roles')]
    public function test_registration_creates_an_unverified_account_without_a_cv(string $role, ?string $approval): void
    {
        Mail::fake();
        $this->postJson('/api/auth/register', $this->registration(['role' => $role]))
            ->assertCreated()->assertJsonPath('requires_verification', true)
            ->assertJsonPath('email', 'learner@example.test')->assertJsonMissingPath('password');
        $user = User::sole();
        $this->assertSame($role, $user->role->value);
        $this->assertSame($approval, $user->instructor_status?->value);
        $this->assertNull($user->cv_path);
        $this->assertFalse($user->hasVerifiedEmail());
        $this->assertTrue(Hash::check('ExamplePass42', $user->password));
        $this->assertDatabaseHas('email_otps', ['user_id' => $user->id]);
        $this->assertGuest();
        $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'ExamplePass42'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->assertGuest();
        $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'IncorrectPass42'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'Invalid credentials or unavailable account.');
        $this->assertGuest();

        Sanctum::actingAs($user);
        $this->getJson('/api/profile')->assertForbidden();
    }

    public function test_duplicate_normalized_email_is_rejected(): void
    {
        User::factory()->create(['email' => 'learner@example.test']);
        $this->postJson('/api/auth/register', $this->registration())
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->assertDatabaseCount('users', 1);
    }

    public function test_required_fields_are_reported_as_json(): void
    {
        $this->postJson('/api/auth/register', [])->assertUnprocessable()
            ->assertJsonStructure(['message', 'errors'])
            ->assertJsonValidationErrors(['name', 'email', 'password', 'role']);
    }

    public static function invalidInputs(): array
    {
        return [
            [['password_confirmation' => 'different'], 'password'],
            [['email' => 'invalid'], 'email'],
            [['role' => 'admin'], 'role'],
            [['role' => 'unknown'], 'role'],
            [['instructor_status' => 'approved'], 'instructor_status'],
            [['email_verified_at' => '2026-01-01'], 'email_verified_at'],
            [['status' => 'active'], 'status'],
        ];
    }

    #[DataProvider('invalidInputs')]
    public function test_invalid_input_creates_no_account(array $changes, string $field): void
    {
        $this->postJson('/api/auth/register', $this->registration($changes))
            ->assertUnprocessable()->assertJsonValidationErrors($field);
        $this->assertDatabaseCount('users', 0);
    }
}
