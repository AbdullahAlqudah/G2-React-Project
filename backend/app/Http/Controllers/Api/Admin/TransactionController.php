<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TransactionController extends Controller
{
    // Retrieve transactions with search and filters.
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'string', 'max:30'],
            'currency' => ['nullable', 'string', 'size:3'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = DB::table('orders')
            ->leftJoin('users', 'orders.user_id', '=', 'users.id')
            ->select([
                'orders.id',
                'orders.user_id',
                'orders.total',
                'orders.currency',
                'orders.status',
                'orders.paid_at',
                'orders.created_at',
                'users.name as customer_name',
                'users.email as customer_email',
            ]);

        // Search by customer name or email.
        if (!empty($filters['search'])) {
            $search = $filters['search'];

            $query->where(function ($query) use ($search) {
                $query->where('users.name', 'like', "%{$search}%")
                    ->orWhere('users.email', 'like', "%{$search}%");
            });
        }

        // Filter by transaction status.
        if (!empty($filters['status'])) {
            $query->where('orders.status', $filters['status']);
        }

        // Filter by currency.
        if (!empty($filters['currency'])) {
            $query->where(
                'orders.currency',
                strtoupper($filters['currency'])
            );
        }

        // Filter by order creation date.
        if (!empty($filters['from'])) {
            $query->whereDate(
                'orders.created_at',
                '>=',
                $filters['from']
            );
        }

        if (!empty($filters['to'])) {
            $query->whereDate(
                'orders.created_at',
                '<=',
                $filters['to']
            );
        }

        return response()->json(
            $query->orderByDesc('orders.id')
                ->paginate($filters['per_page'] ?? 15)
                ->withQueryString()
        );
    }

    // Retrieve transaction details and purchased courses.
    public function show(int $order)
    {
        $transaction = DB::table('orders')
            ->leftJoin('users', 'orders.user_id', '=', 'users.id')
            ->where('orders.id', $order)
            ->select([
                'orders.id',
                'orders.user_id',
                'orders.total',
                'orders.currency',
                'orders.status',
                'orders.paid_at',
                'orders.created_at',
                'users.name as customer_name',
                'users.email as customer_email',
            ])
            ->first();

        abort_if(
            !$transaction,
            404,
            'Transaction not found.'
        );

        $items = DB::table('order_items')
            ->leftJoin(
                'courses',
                'order_items.course_id',
                '=',
                'courses.id'
            )
            ->where('order_items.order_id', $order)
            ->select([
                'order_items.id',
                'order_items.course_id',
                'order_items.price',
                'courses.title as course_title',
            ])
            ->get();

        return response()->json([
            'data' => [
                'transaction' => $transaction,
                'items' => $items,
            ],
        ]);
    }
}