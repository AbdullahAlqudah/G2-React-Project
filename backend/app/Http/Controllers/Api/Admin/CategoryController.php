<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CategoryController extends Controller
{
    // Retrieve all categories.
    public function index(Request $request)
    {
        $query = Category::query()
            
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = trim($request->string('search')->toString());

                $query->where('name', 'like', '%' . $search . '%');
            })
            ->orderBy('name');

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $results = $query->paginate($perPage);

        return response()->json([
            'data' => $results->items(),
            'meta' => [
                'current_page' => $results->currentPage(),
                'last_page' => $results->lastPage(),
                'per_page' => $results->perPage(),
                'total' => $results->total(),
            ],
        ]);
    }

    // Create a category.
    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => [
                'required',
                'string',
                'max:255',
                'unique:categories,name',
            ],
            'description' => ['nullable', 'string'],
        ]);

        $category = Category::create($data);

        return response()->json([
            'data' => $category,
        ], 201);
    }

    // Retrieve category details.
    public function show(Category $category)
    {
        return response()->json([
            'data' => $category,
        ]);
    }

    // Update a category.
    public function update(
        Request $request,
        Category $category
    ) {
        $data = $request->validate([
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::unique('categories', 'name')
                    ->ignore($category->id),
            ],
            'description' => [
                'sometimes',
                'nullable',
                'string',
            ],
        ]);

        $category->update($data);

        return response()->json([
            'data' => $category->refresh(),
        ]);
    }

    // Delete an unused category.
    public function destroy(Category $category)
    {
        DB::transaction(function () use ($category) {

            $category = Category::query()
                ->lockForUpdate()
                ->findOrFail($category->id);

            $hasCourses = DB::table('courses')
                ->where('category_id', $category->id)
                ->exists();

            abort_if(
                $hasCourses,
                409,
                'Cannot delete a category assigned to courses.'
            );

            $category->delete();
        });

        return response()->json([
            'message' => 'Category deleted successfully.',
        ]);
    }
}