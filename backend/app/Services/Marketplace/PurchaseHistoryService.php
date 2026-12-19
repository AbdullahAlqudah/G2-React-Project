<?php

namespace App\Services\Marketplace;

use App\Models\Order;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PurchaseHistoryService
{
    public function __construct(private CourseCatalogService $catalog) {}

    private function orders(User $user): HasMany
    {
        return $user->orders()->with(['items' => fn ($items) => $items->orderBy('id'),
            'items.course' => fn ($courses) => $this->catalog->publicCourses($courses->getQuery())->select(['id', 'title'])]);
    }

    public function index(User $user, array $filters): LengthAwarePaginator
    {
        $query = $this->orders($user);
        if (isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return $query->latest()->orderByDesc('id')->paginate($filters['per_page'] ?? 8)->appends($filters);
    }

    public function show(User $user, string $id): Order
    {
        return $this->orders($user)->findOrFail($id);
    }
}
