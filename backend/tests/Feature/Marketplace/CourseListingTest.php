<?php

namespace Tests\Feature\Marketplace;

use App\Models\Category;
use App\Models\Course;
use App\Models\Review;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CourseListingTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/marketplace/courses';

    public function test_guest_sees_only_available_courses_and_filter_options(): void
    {
        $public = Course::factory()->published()->create();
        Course::factory()->draft()->create();
        Course::factory()->create(['status' => 'suspended']);
        Course::factory()->published()->create(['deleted_at' => now()]);
        Course::factory()->published()->for(User::factory()->pendingInstructor(), 'instructor')->create();
        Course::factory()->published()->for(User::factory()->approvedInstructor()->state(['status' => 'blocked']), 'instructor')->create();

        $response = $this->getJson(self::URL)->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $public->id)
            ->assertJsonPath('meta.total', 1)
            ->assertJsonCount(1, 'filters.categories')
            ->assertJsonCount(1, 'filters.instructors');

        $this->assertEqualsCanonicalizing(
            ['id', 'title', 'description', 'level', 'price', 'rating', 'thumbnail_url', 'category', 'instructor'],
            array_keys($response->json('data.0'))
        );
        $this->assertEqualsCanonicalizing(['id', 'name'], array_keys($response->json('data.0.instructor')));
        $this->assertEqualsCanonicalizing(['id', 'name'], array_keys($response->json('filters.instructors.0')));
    }

    public function test_search_matches_titles_descriptions_and_instructor_names_without_bypassing_public_scope(): void
    {
        $a = Course::factory()->published()->create(['title' => 'Learn Laravel']);
        $b = Course::factory()->published()->create(['title' => 'APIs', 'description' => 'laravel basics']);
        $c = Course::factory()->published()->for(User::factory()->approvedInstructor()->state(['name' => 'Laravel Teacher']), 'instructor')->create();
        Course::factory()->draft()->create(['title' => 'Laravel']);
        Course::factory()->published()->create(['title' => 'React']);

        $result = $this->getJson(self::URL.'?search=LARAVEL')->assertOk()->assertJsonCount(3, 'data');
        $this->assertEqualsCanonicalizing([$a->id, $b->id, $c->id], array_column($result->json('data'), 'id'));
        $this->getJson(self::URL.'?search=%25')->assertOk()->assertJsonPath('meta.total', 0);
    }

    public function test_combined_filters_and_free_paid_price_ranges(): void
    {
        $category = Category::factory()->create();
        $instructor = User::factory()->approvedInstructor()->create();
        $free = Course::factory()->published()->free()->for($category)->for($instructor, 'instructor')->create(['level' => 'beginner']);
        $paid = Course::factory()->published()->for($category)->for($instructor, 'instructor')->create(['level' => 'beginner', 'price' => 25]);
        Course::factory()->published()->for($category)->for($instructor, 'instructor')->create(['level' => 'advanced', 'price' => 30]);
        Course::factory()->published()->for($category)->create(['price' => 25, 'level' => 'beginner']);
        Course::factory()->published()->for($instructor, 'instructor')->create(['price' => 25, 'level' => 'beginner']);

        $base = self::URL.'?category_id='.$category->id.'&instructor_id='.$instructor->id.'&level=beginner';
        $this->getJson($base.'&price_type=free')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $free->id);
        $this->getJson($base.'&price_type=paid&min_price=20&max_price=30')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $paid->id);
        $this->getJson($base.'&max_price=0')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $free->id);
        $this->getJson($base.'&min_price=25.01')->assertOk()->assertJsonPath('meta.total', 0);
    }

    public function test_rating_filter_uses_visible_reviews_and_rating_sort_places_unrated_last(): void
    {
        $a = Course::factory()->published()->create();
        $b = Course::factory()->published()->create();
        $c = Course::factory()->published()->create();
        Review::factory()->for($a)->create(['rating' => 5]);
        Review::factory()->for($a)->create(['rating' => 4]);
        Review::factory()->for($a)->create(['rating' => 1, 'is_hidden' => true]);
        Review::factory()->for($b)->create(['rating' => 3]);
        Review::factory()->for($c)->create(['rating' => 5, 'is_hidden' => true]);

        $result = $this->getJson(self::URL.'?sort=rating_desc')->assertOk();
        $this->assertSame([$a->id, $b->id, $c->id], array_column($result->json('data'), 'id'));
        $result->assertJsonPath('data.0.rating', 4.5)->assertJsonPath('data.2.rating', null);

        $this->getJson(self::URL.'?min_rating=4.5')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $a->id);
        $this->getJson(self::URL.'?min_rating=4.6')->assertOk()->assertJsonPath('meta.total', 0);
    }

    public function test_stable_sorting_and_pagination(): void
    {
        $this->freezeTime();
        $a = Course::factory()->published()->create(['price' => 10]);
        $b = Course::factory()->published()->create(['price' => 10]);
        $c = Course::factory()->published()->create(['price' => 30]);

        $r = $this->getJson(self::URL.'?sort=price_asc&per_page=2')->assertOk()->assertJsonPath('meta.total', 3)->assertJsonPath('meta.last_page', 2);
        $this->assertSame([$b->id, $a->id], array_column($r->json('data'), 'id'));
        $this->assertStringContainsString('sort=price_asc', $r->json('links.next'));
        $this->getJson(self::URL.'?sort=price_asc&per_page=2&page=2')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $c->id);
        foreach (['newest', 'price_desc'] as $sort) {
            $r = $this->getJson(self::URL.'?sort='.$sort)->assertOk();
            $this->assertSame([$c->id, $b->id, $a->id], array_column($r->json('data'), 'id'));
        }
    }

    public function test_invalid_filters_return_422_and_empty_catalog_returns_200(): void
    {
        foreach ([
            'category_id=0' => 'category_id', 'instructor_id=-1' => 'instructor_id',
            'level=wrong' => 'level', 'price_type=wrong' => 'price_type',
            'min_price=-1' => 'min_price', 'min_price=10&max_price=5' => 'max_price',
            'min_rating=6' => 'min_rating', 'sort=title%3Bdrop' => 'sort',
            'page=0' => 'page', 'per_page=25' => 'per_page',
            'search%5B%5D=a' => 'search',
        ] as $query => $field) {
            $this->getJson(self::URL.'?'.$query)->assertUnprocessable()->assertJsonValidationErrors($field);
        }

        $this->getJson(self::URL)->assertOk()->assertJsonPath('data', [])
            ->assertJsonPath('meta.total', 0)->assertJsonPath('filters.categories', [])
            ->assertJsonPath('filters.instructors', []);
    }
}
