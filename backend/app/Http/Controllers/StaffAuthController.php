<?php

namespace App\Http\Controllers;

use App\Models\StaffAccount;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;

class StaffAuthController extends Controller
{
    // Valid bcrypt hash of a random string used to equalize response timing on unknown usernames.
    private const DUMMY_BCRYPT_HASH = '$2y$12$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ01234';

    public function index()
    {
        return response()->json(StaffAccount::orderBy('id')->get());
    }

    public function me(Request $request)
    {
        $identity = $request->attributes->get('identity');
        abort_unless(($identity['purpose'] ?? '') === 'staff', 403);
        $account = StaffAccount::findByIdentitySub($identity['sub'] ?? null);
        abort_unless($account, 404);

        return response()->json($account);
    }

    public function store(Request $request)
    {
        $rawUsername = strtolower(trim((string) $request->input('username', '')));
        $rawEmail = $request->input('email');
        $normalizedEmail = is_string($rawEmail) && trim($rawEmail) !== ''
            ? strtolower(trim($rawEmail))
            : null;

        $request->merge([
            'username' => $rawUsername,
            'email' => $normalizedEmail,
        ]);

        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'username' => [
                'required',
                'string',
                'min:4',
                'max:40',
                'regex:/\A[a-z0-9._-]+\z/',
                Rule::unique('staff_accounts', 'username'),
            ],
            'email' => ['nullable', 'email', 'max:255', Rule::unique('staff_accounts', 'email')],
            'password' => ['required', 'string', 'min:8', 'max:128'],
            'role' => ['required', 'in:admin,cashier,kitchen'],
        ], [
            'username.regex' => 'Username hanya boleh berisi huruf kecil, angka, titik, garis bawah, atau strip.',
            'username.unique' => 'Username sudah digunakan.',
            'username.min' => 'Username minimal 4 karakter.',
            'email.unique' => 'Email sudah terdaftar pada akun staf lain.',
            'password.min' => 'Password minimal 8 karakter.',
        ]);

        $account = StaffAccount::create([
            'google_sub' => null,
            'email' => $data['email'] ?? null,
            'username' => $data['username'],
            'password' => Hash::make($data['password']),
            'auth_provider' => 'local',
            'name' => trim($data['name']),
            'status' => 'approved',
            'role' => $data['role'],
        ]);

        return response()->json($account, 201);
    }

    public function resetPassword(Request $request)
    {
        $data = $request->validate([
            'id' => ['required', 'integer', 'min:1'],
            'password' => ['required', 'string', 'min:8', 'max:128'],
        ], [
            'password.min' => 'Password baru minimal 8 karakter.',
        ]);

        $account = StaffAccount::find($data['id']);
        abort_unless($account, 404);
        abort_unless(
            $account->auth_provider === 'local',
            422,
            'Akun Google tidak menggunakan password lokal.'
        );

        $account->update([
            'password' => Hash::make($data['password']),
        ]);

        return response()->json([
            'id' => $account->id,
            'username' => $account->username,
            'message' => 'Password berhasil diperbarui.',
        ]);
    }

    public function loginCredentials(Request $request)
    {
        $identity = $request->attributes->get('identity');
        abort_unless(($identity['purpose'] ?? '') === 'credentials_login', 403);

        $data = $request->validate([
            'username' => ['required', 'string', 'max:64'],
            'password' => ['required', 'string', 'max:128'],
            'client_ip' => ['nullable', 'string', 'max:64'],
        ]);

        $username = strtolower(trim($data['username']));
        $clientIp = is_string($data['client_ip'] ?? null) && $data['client_ip'] !== ''
            ? $data['client_ip']
            : ($request->ip() ?: 'unknown');

        $rateKey = 'staff-cred-login:'.hash('sha256', $username.'|'.$clientIp);
        if (RateLimiter::tooManyAttempts($rateKey, 5)) {
            $retryAfter = RateLimiter::availableIn($rateKey);

            return response()->json([
                'message' => "Terlalu banyak percobaan login gagal. Coba lagi dalam {$retryAfter} detik.",
            ], 429);
        }

        $account = StaffAccount::withTrashed()
            ->where('auth_provider', 'local')
            ->where('username', $username)
            ->first();

        $passwordToCheck = (string) $data['password'];
        $storedHash = $account && is_string($account->password) && $account->password !== ''
            ? $account->password
            : self::DUMMY_BCRYPT_HASH;

        $isValidPassword = Hash::check($passwordToCheck, $storedHash);

        if (! $account || ! $isValidPassword) {
            RateLimiter::hit($rateKey, 60);

            return response()->json([
                'message' => 'Username atau password salah.',
            ], 401);
        }

        if ($account->trashed() || $account->status !== 'approved' || empty($account->role)) {
            RateLimiter::hit($rateKey, 60);

            return response()->json([
                'message' => 'Akun ini sedang dinonaktifkan atau belum memiliki akses.',
            ], 403);
        }

        RateLimiter::clear($rateKey);

        return response()->json([
            'sub' => 'local:'.$account->id,
            'account' => $account,
        ]);
    }

    public function destroy(Request $request)
    {
        $data = $request->validate(['id' => 'required|integer|min:1']);

        return $this->changeAccount($request, ['id' => $data['id'], 'status' => 'disabled', 'role' => null], true);
    }

    public function update(Request $request)
    {
        $id = (int) $request->input('id', 0);

        if ($request->has('username')) {
            $rawUsername = $request->input('username');
            $request->merge([
                'username' => is_string($rawUsername) ? strtolower(trim($rawUsername)) : $rawUsername,
            ]);
        }
        if ($request->has('email')) {
            $rawEmail = $request->input('email');
            $request->merge([
                'email' => is_string($rawEmail) && trim($rawEmail) !== '' ? strtolower(trim($rawEmail)) : null,
            ]);
        }

        $data = $request->validate([
            'id' => 'required|integer|min:1',
            'status' => 'required|in:pending,approved,rejected,disabled',
            'role' => 'nullable|in:admin,cashier,kitchen',
            'name' => 'sometimes|required|string|min:2|max:120',
            'username' => [
                'sometimes',
                'nullable',
                'string',
                'min:4',
                'max:40',
                'regex:/\A[a-z0-9._-]+\z/',
                Rule::unique('staff_accounts', 'username')->ignore($id),
            ],
            'email' => [
                'sometimes',
                'nullable',
                'email',
                'max:255',
                Rule::unique('staff_accounts', 'email')->ignore($id),
            ],
        ], [
            'name.min' => 'Nama lengkap minimal 2 karakter.',
            'username.min' => 'Username minimal 4 karakter.',
            'username.regex' => 'Username hanya boleh berisi huruf kecil, angka, titik, garis bawah, atau strip.',
            'username.unique' => 'Username sudah digunakan.',
            'email.unique' => 'Email sudah terdaftar pada akun staf lain.',
        ]);
        abort_if($data['status'] === 'approved' && empty($data['role']), 422);

        return $this->changeAccount($request, $data);
    }

    private function changeAccount(Request $request, array $data, bool $archive = false)
    {
        return DB::transaction(function () use ($request, $data, $archive) {
            // Stable lock order serializes simultaneous admin removals.
            $accounts = StaffAccount::orderBy('id')->lockForUpdate()->get();
            $actor = $accounts->firstWhere('id', $request->attributes->get('staff')->id);
            abort_unless($actor && $actor->status === 'approved' && $actor->role === 'admin', 403);
            $account = $accounts->firstWhere('id', $data['id']);
            abort_unless($account, 404);
            $bootstrapAdmins = config('staff.bootstrap_admins', ['ikbalgsr46@gmail.com']);
            $targetEmail = strtolower(trim((string) $account->email));
            $isBootstrapTarget = $targetEmail !== '' && in_array($targetEmail, $bootstrapAdmins, true);

            // Allow approving non-approved bootstrap admins from /admin/accounts
            // while ensuring they always receive the admin role.
            if ($isBootstrapTarget && ! $archive && $data['status'] === 'approved' && $account->status !== 'approved') {
                $data['role'] = 'admin';
            }

            $removing = $archive || $data['status'] !== 'approved' || ($data['role'] ?? null) !== 'admin';
            abort_if($account->id === $actor->id && $removing, 409, 'Tidak dapat mencabut akses atau menurunkan peran akun sendiri.');
            abort_if(
                $isBootstrapTarget && $account->id !== $actor->id && $removing,
                403,
                'Akun Super Admin utama tidak dapat dinonaktifkan atau diturunkan perannya.'
            );
            abort_if(
                $account->status === 'approved' && $account->role === 'admin' && $removing
                    && $accounts->where('status', 'approved')->where('role', 'admin')->count() <= 1,
                409,
                'Cannot remove the last approved admin.'
            );

            $updates = [
                'status' => $data['status'],
                'role' => $data['role'] ?? null,
            ];
            if (array_key_exists('name', $data)) {
                $updates['name'] = trim($data['name']);
            }
            if (array_key_exists('username', $data)) {
                if ($account->auth_provider === 'local') {
                    abort_if(empty($data['username']), 422, 'Username wajib diisi untuk akun lokal.');
                    $updates['username'] = $data['username'];
                }
            }
            if (array_key_exists('email', $data)) {
                if ($account->auth_provider === 'google' && empty($data['email'])) {
                    abort(422, 'Email tidak dapat dikosongkan untuk akun Google.');
                }
                $updates['email'] = $data['email'];
            }

            $account->update($updates);
            if ($archive) {
                $account->delete();
            }

            return response()->json($account);
        });
    }

    // Daftarkan identitas Google terverifikasi; akun baru menunggu persetujuan, kecuali admin bootstrap.
    public function provision(Request $request)
    {
        abort_unless($request->attributes->get('identity')['purpose'] === 'provision', 403);
        $data = $request->validate([
            'sub' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'email_verified' => 'required|accepted',
            'name' => 'required|string|max:255',
        ]);
        abort_unless($request->input('email_verified') === true, 422);
        $account = DB::transaction(function () use ($data) {
            $normalizedEmail = strtolower(trim((string) $data['email']));
            $existing = StaffAccount::withTrashed()->where('google_sub', $data['sub'])->lockForUpdate()->first();
            $bootstrapAdmins = config('staff.bootstrap_admins', ['ikbalgsr46@gmail.com']);
            $isBootstrap = in_array($normalizedEmail, $bootstrapAdmins, true);
            if ($existing) {
                if ($existing->trashed()) {
                    if ($isBootstrap) {
                        $existing->restore();
                    } else {
                        return $existing;
                    }
                }
                if ($isBootstrap && ($existing->status !== 'approved' || $existing->role !== 'admin')) {
                    $existing->update(['status' => 'approved', 'role' => 'admin']);
                }

                return $existing;
            }
            abort_if(StaffAccount::withTrashed()->whereRaw('LOWER(email) = ?', [$normalizedEmail])->exists(), 409, 'Email already linked.');

            return StaffAccount::create([
                'google_sub' => $data['sub'],
                'email' => $normalizedEmail,
                'auth_provider' => 'google',
                'name' => $data['name'],
                'status' => $isBootstrap ? 'approved' : 'pending',
                'role' => $isBootstrap ? 'admin' : null,
            ]);
        });

        return response()->json($account, $account->wasRecentlyCreated ? 201 : 200);
    }
}
