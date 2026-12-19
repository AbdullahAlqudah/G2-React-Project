<?php

namespace Tests\Feature\Career;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\CareerPath;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CareerGoalTest extends TestCase
{
    use RefreshDatabase;

    private User $student;

    private CareerPath $careerPath;

    protected function setUp(): void
    {
        parent::setUp();

        $this->student = User::factory()->create([
            'role' => UserRole::Student,
            'status' => UserStatus::Active,
            'career_path_id' => null,
        ]);

        $this->careerPath = CareerPath::factory()->create([
            'title' => 'Backend Developer',
        ]);
    }

    public function test_guest_can_view_career_paths(): void
    {
        $this->getJson('/api/career-paths')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonFragment([
                'title' => 'Backend Developer',
            ]);
    }

    public function test_guest_can_view_career_path_details(): void
    {
        $skill = Skill::factory()->create([
            'name' => 'PHP',
        ]);

        $this->careerPath->skills()->attach($skill->id, [
            'required_level' => 'beginner',
        ]);

        $this->getJson(
            "/api/career-paths/{$this->careerPath->id}"
        )
            ->assertOk()
            ->assertJsonPath('data.title', 'Backend Developer')
            ->assertJsonPath('data.skills_count', 1)
            ->assertJsonPath('data.skills.0.name', 'PHP')
            ->assertJsonPath(
                'data.skills.0.required_level',
                'beginner'
            );
    }

    public function test_invalid_career_path_returns_404(): void
    {
        $this->getJson('/api/career-paths/999999')
            ->assertNotFound();
    }

    public function test_student_can_view_empty_career_goal(): void
    {
        Sanctum::actingAs($this->student);

        $this->getJson('/api/student/career-goal')
            ->assertOk()
            ->assertJsonPath('data', null);
    }

    public function test_student_can_select_career_goal(): void
    {
        Sanctum::actingAs($this->student);

        $this->putJson('/api/student/career-goal', [
            'career_path_id' => $this->careerPath->id,
        ])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.id', $this->careerPath->id);

        $this->assertDatabaseHas('users', [
            'id' => $this->student->id,
            'career_path_id' => $this->careerPath->id,
        ]);
    }

    public function test_student_can_change_career_goal(): void
    {
        Sanctum::actingAs($this->student);

        $this->student->update([
            'career_path_id' => $this->careerPath->id,
        ]);

        $newCareerPath = CareerPath::factory()->create([
            'title' => 'AI Engineer',
        ]);

        $this->putJson('/api/student/career-goal', [
            'career_path_id' => $newCareerPath->id,
        ])
            ->assertOk()
            ->assertJsonPath('data.id', $newCareerPath->id);

        $this->assertDatabaseHas('users', [
            'id' => $this->student->id,
            'career_path_id' => $newCareerPath->id,
        ]);
    }

    public function test_student_can_view_selected_career_goal(): void
    {
        $this->student->update([
            'career_path_id' => $this->careerPath->id,
        ]);

        Sanctum::actingAs($this->student);

        $this->getJson('/api/student/career-goal')
            ->assertOk()
            ->assertJsonPath('data.id', $this->careerPath->id);
    }

    public function test_invalid_career_goal_is_rejected(): void
    {
        Sanctum::actingAs($this->student);

        $this->putJson('/api/student/career-goal', [
            'career_path_id' => 999999,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('career_path_id');
    }

    public function test_career_path_id_is_required(): void
    {
        Sanctum::actingAs($this->student);

        $this->putJson('/api/student/career-goal', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('career_path_id');
    }

    public function test_guest_cannot_access_student_career_goal(): void
    {
        $this->getJson('/api/student/career-goal')
            ->assertUnauthorized();

        $this->putJson('/api/student/career-goal', [
            'career_path_id' => $this->careerPath->id,
        ])->assertUnauthorized();
    }

    public function test_instructor_cannot_select_career_goal(): void
    {
        $instructor = User::factory()->create([
            'role' => UserRole::Instructor,
            'status' => UserStatus::Active,
        ]);

        Sanctum::actingAs($instructor);

        $this->putJson('/api/student/career-goal', [
            'career_path_id' => $this->careerPath->id,
        ])->assertForbidden();
    }

    public function test_admin_cannot_select_career_goal(): void
    {
        $admin = User::factory()->create([
            'role' => UserRole::Admin,
            'status' => UserStatus::Active,
        ]);

        Sanctum::actingAs($admin);

        $this->putJson('/api/student/career-goal', [
            'career_path_id' => $this->careerPath->id,
        ])->assertForbidden();
    }
}
