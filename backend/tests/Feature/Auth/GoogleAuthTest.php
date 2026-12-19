<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as GoogleUser;
use Laravel\Socialite\Two\InvalidStateException;
use Tests\TestCase;

class GoogleAuthTest extends TestCase
{
    use RefreshDatabase;

    private function mockGoogle(
        string $email = 'google@example.com',
        bool $verified = true
    ): void {
        $googleUser = (new GoogleUser())
            ->setRaw(['email_verified' => $verified])
            ->map([
                'id' => 'google-test-123',
                'name' => 'Google Student',
                'email' => $email,
            ]);

        Socialite::shouldReceive('driver')
            ->with('google')
            ->once()
            ->andReturnSelf();

        Socialite::shouldReceive('user')
            ->once()
            ->andReturn($googleUser);
    }

    public function test_google_creates_student_account(): void
    {
        $this->mockGoogle();

        $this->get('/auth/google/callback')
            ->assertRedirect();

        $this->assertDatabaseHas('users', [
            'email' => 'google@example.com',
            'google_id' => 'google-test-123',
            'role' => 'student',
            'status' => 'active',
        ]);

        $user = User::where('google_id', 'google-test-123')->firstOrFail();

        $this->assertNotNull($user->email_verified_at);
        $this->assertAuthenticatedAs($user, 'web');
    }

    public function test_existing_google_user_can_sign_in(): void
    {
        $user = User::factory()->student()->create([
            'email' => 'google@example.com',
            'google_id' => 'google-test-123',
        ]);

        $count = User::count();

        $this->mockGoogle();

        $this->get('/auth/google/callback')
            ->assertRedirect();

        $this->assertAuthenticatedAs($user, 'web');
        $this->assertSame($count, User::count());
    }

    public function test_local_account_is_not_linked_automatically(): void
    {
        $user = User::factory()->student()->create([
            'email' => 'google@example.com',
        ]);

        $this->mockGoogle();

        $response = $this->get('/auth/google/callback');

        $this->assertStringContainsString(
            'google_error=account_exists',
            $response->headers->get('Location')
        );

        $this->assertGuest('web');
        $this->assertNull($user->fresh()->google_id);
    }

    public function test_admin_cannot_sign_in_with_google(): void
    {
        User::factory()->admin()->create([
            'email' => 'google@example.com',
            'google_id' => 'google-test-123',
        ]);

        $this->mockGoogle();

        $response = $this->get('/auth/google/callback');

        $this->assertStringContainsString(
            'google_error=account_unavailable',
            $response->headers->get('Location')
        );

        $this->assertGuest('web');
    }

    public function test_instructor_cannot_sign_in_with_google(): void
    {
        User::factory()->approvedInstructor()->create([
            'email' => 'google@example.com',
            'google_id' => 'google-test-123',
        ]);

        $this->mockGoogle();

        $response = $this->get('/auth/google/callback');

        $this->assertStringContainsString(
            'google_error=account_unavailable',
            $response->headers->get('Location')
        );

        $this->assertGuest('web');
    }

    public function test_blocked_user_cannot_sign_in(): void
    {
        User::factory()->student()->create([
            'email' => 'google@example.com',
            'google_id' => 'google-test-123',
            'status' => 'blocked',
        ]);

        $this->mockGoogle();

        $response = $this->get('/auth/google/callback');

        $this->assertStringContainsString(
            'google_error=account_unavailable',
            $response->headers->get('Location')
        );

        $this->assertGuest('web');
    }

    public function test_deleted_user_cannot_sign_in(): void
    {
        $user = User::factory()->student()->create([
            'email' => 'google@example.com',
            'google_id' => 'google-test-123',
        ]);

        $user->delete();

        $this->mockGoogle();

        $response = $this->get('/auth/google/callback');

        $this->assertStringContainsString(
            'google_error=account_unavailable',
            $response->headers->get('Location')
        );

        $this->assertGuest('web');
    }

    public function test_unverified_google_email_is_rejected(): void
    {
        $this->mockGoogle(verified: false);

        $response = $this->get('/auth/google/callback');

        $this->assertStringContainsString(
            'google_error=unverified_email',
            $response->headers->get('Location')
        );

        $this->assertGuest('web');

        $this->assertDatabaseMissing('users', [
            'google_id' => 'google-test-123',
        ]);
    }

    public function test_invalid_oauth_state_is_rejected(): void
    {
        Socialite::shouldReceive('driver')
            ->with('google')
            ->once()
            ->andReturnSelf();

        Socialite::shouldReceive('user')
            ->once()
            ->andThrow(new InvalidStateException());

        $response = $this->get('/auth/google/callback');

        $this->assertStringContainsString(
            'google_error=google_failed',
            $response->headers->get('Location')
        );

        $this->assertGuest('web');
    }
}