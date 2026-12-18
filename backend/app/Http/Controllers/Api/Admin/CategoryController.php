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
    public function index()
    {
        return response()->json([
            'data' => Category::orderBy('name')->get(),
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