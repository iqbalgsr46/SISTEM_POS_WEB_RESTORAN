<?php

namespace App\Http\Controllers;

use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class CustomerAuthController extends Controller
{
    public function google(Request $request): JsonResponse
    {
        abort_unless(($request->attributes->get('identity')['purpose'] ?? '') === 'customer_auth', 403);

        $data = validator([
            'sub' => trim((string) $request->input('sub', '')),
            'email' => strtolower(trim((string) $request->input('email', ''))),
            'email_verified' => $request->input('email_verified'),
            'name' => trim((string) $request->input('name', '')),
            'picture' => $request->input('picture') ? trim((string) $request->input('picture')) : null,
        ], [
            'sub' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email:rfc', 'max:255'],
            'email_verified' => ['required', 'accepted'],
            'name' => ['required', 'string', 'min:1', 'max:120'],
            'picture' => ['nullable', 'url:https', 'max:500'],
        ])->validate();

        abort_unless($request->input('email_verified') === true, 422, 'Email Google belum terverifikasi.');

        $user = DB::transaction(function () use ($data) {
            $bySub = User::query()->where('google_sub', $data['sub'])->lockForUpdate()->first();
            if ($bySub) {
                abort_unless($bySub->role === 'CUSTOMER', 403, 'Akun bukan akun pelanggan.');
                $updates = [
                    'avatar_url' => $data['picture'] ?? $bySub->avatar_url,
                ];
                if (! $bySub->email_verified_at) {
                    $updates['email_verified_at'] = now();
                }
                if ($bySub->email !== $data['email'] && ! User::query()->where('email', $data['email'])->where('id', '!=', $bySub->id)->exists()) {
                    $updates['email'] = $data['email'];
                }
                if (trim((string) $bySub->name) === '') {
                    $updates['name'] = $data['name'];
                }
                $bySub->update($updates);
                return $bySub;
            }

            $byEmail = User::query()->where('email', $data['email'])->lockForUpdate()->first();
            if ($byEmail) {
                abort_unless($byEmail->role === 'CUSTOMER', 403, 'Akun bukan akun pelanggan.');
                $updates = [
                    'google_sub' => $data['sub'],
                    'avatar_url' => $data['picture'] ?? $byEmail->avatar_url,
                ];
                // Cegah pre-account hijacking: reset password jika akun lama belum pernah diverifikasi email.
                if (! $byEmail->email_verified_at) {
                    $updates['email_verified_at'] = now();
                    $updates['password'] = Hash::make(Str::random(48));
                    $updates['name'] = $data['name'];
                }
                $byEmail->update($updates);
                return $byEmail;
            }

            // Seluruh registrasi publik wajib ber-role CUSTOMER; field role dari client selalu diabaikan.
            return User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'google_sub' => $data['sub'],
                'email_verified_at' => now(),
                'avatar_url' => $data['picture'],
                'password' => Hash::make(Str::random(48)),
                'role' => 'CUSTOMER',
            ]);
        });

        $orderCount = Order::query()
            ->where('user_id', $user->id)
            ->where('is_simulation', false)
            ->count();

        return response()->json($this->serializeCustomer($user, $orderCount), $user->wasRecentlyCreated ? 201 : 200);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->attributes->get('customer');
        $orderCount = Order::query()
            ->where('user_id', $customer->id)
            ->where('is_simulation', false)
            ->count();

        return response()->json($this->serializeCustomer($customer, $orderCount));
    }

    public function updateProfile(Request $request): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->attributes->get('customer');

        $rawPhone = trim((string) $request->input('phone', ''));
        $normalizedPhone = $rawPhone === '' ? null : $this->normalizePhone($rawPhone);

        $data = validator([
            'name' => trim((string) $request->input('name', $customer->name)),
            'phone' => $normalizedPhone,
        ], [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'phone' => ['nullable', 'string', 'min:8', 'max:20', 'regex:/^\+?[0-9]+$/'],
        ], [
            'name.required' => 'Nama lengkap wajib diisi.',
            'name.min' => 'Nama lengkap minimal 2 karakter.',
            'phone.regex' => 'Format nomor WhatsApp tidak valid.',
            'phone.min' => 'Nomor WhatsApp minimal 8 digit.',
        ])->validate();

        // Email, role, dan google_sub tidak pernah dapat diubah melalui endpoint ini.
        $customer->update([
            'name' => $data['name'],
            'phone' => $data['phone'],
        ]);

        $orderCount = Order::query()
            ->where('user_id', $customer->id)
            ->where('is_simulation', false)
            ->count();

        return response()->json($this->serializeCustomer($customer->fresh(), $orderCount));
    }

    public function orders(Request $request): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->attributes->get('customer');
        $orders = Order::query()
            ->with(['items', 'restaurantTable'])
            ->where('is_simulation', false)
            ->where('user_id', $customer->id)
            ->latest('id')
            ->get();

        return response()->json(OrderResource::collection($orders));
    }

    private function normalizePhone(string $raw): string
    {
        $trimmed = trim($raw);
        $hasPlus = str_starts_with($trimmed, '+');
        $digits = preg_replace('/\D+/', '', $trimmed) ?? '';
        return $hasPlus ? '+'.$digits : $digits;
    }

    private function serializeCustomer(User $user, int $orderCount): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'emailVerified' => $user->email_verified_at !== null,
            'phone' => $user->phone ?? '',
            'avatarUrl' => $user->avatar_url ?? '',
            'role' => $user->role,
            'orderCount' => $orderCount,
            'createdAt' => $user->created_at?->toISOString(),
        ];
    }
}
