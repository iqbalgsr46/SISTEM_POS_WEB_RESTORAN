<?php

namespace App\Http\Requests;

use App\Enums\OrderStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        $role = $this->attributes->get('staff')?->role;

        if ($this->input('status') === OrderStatus::Cancelled->value && ! in_array($role, ['admin', 'cashier'], true)) {
            return false;
        }

        if ($this->has('paymentStatus') && ! in_array($role, ['admin', 'cashier'], true)) {
            return false;
        }

        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('paymentStatus'))) {
            $this->merge(['paymentStatus' => strtoupper(trim($this->input('paymentStatus')))]);
        }
    }

    public function rules(): array
    {
        return [
            'id' => ['required', 'string', 'max:80'],
            'status' => ['required_without_all:items,paymentStatus', Rule::enum(OrderStatus::class)],
            'items' => ['required_without_all:status,paymentStatus', 'array', 'min:1', 'max:50'],
            'items.*.id' => ['required', 'integer', 'distinct'],
            'items.*.ready' => ['required', 'boolean'],
            'paymentStatus' => ['required_without_all:status,items', Rule::in(['PAID'])],
        ];
    }
}
