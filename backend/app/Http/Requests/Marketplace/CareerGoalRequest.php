<?php

namespace App\Http\Requests\Marketplace;

use App\Models\AiSession;
use Illuminate\Foundation\Http\FormRequest;

class CareerGoalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('useMarketplace', AiSession::class) ?? false;
    }

    public function rules(): array
    {
        return [
            'career_path_id' => ['required', 'integer', 'exists:career_paths,id'],
            'user_id' => ['prohibited'],
            'skill_scores' => ['prohibited'],
            'level' => ['prohibited'],
        ];
    }
}
