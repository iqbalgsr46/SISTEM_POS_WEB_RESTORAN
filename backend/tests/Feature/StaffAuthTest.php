<?php
namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StaffAuthTest extends TestCase
{
    use RefreshDatabase;

    private function signed(string $method, string $uri, array $body, array $claims): array
    {
        config(['staff.secret' => str_repeat('s', 64)]);
        $payload = rtrim(strtr(base64_encode(json_encode([...$claims, 'exp' => time() + 30, 'method' => $method, 'uri' => $uri, 'body' => hash('sha256', json_encode($body))])), '+/', '-_'), '=');
        return ['X-Staff-Identity' => $payload.'.'.hash_hmac('sha256', $payload, config('staff.secret'))];
    }

    public function test_verified_google_registration_persists_pending_and_exact_bootstrap_only(): void
    {
        $body = ['sub' => 'google-123', 'email' => 'someone@example.com', 'email_verified' => true, 'name' => 'Staff'];
        $headers = $this->signed('POST', '/api/auth/google', $body, ['purpose' => 'provision']);
        $this->postJson('/api/auth/google', $body, $headers)->assertCreated()->assertJsonPath('status', 'pending')->assertJsonPath('role', null);
        $this->assertDatabaseHas('staff_accounts', ['google_sub' => 'google-123', 'status' => 'pending']);
        $body['sub'] = 'bootstrap'; $body['email'] = 'ikbalgsr46@gmail.com';
        $this->postJson('/api/auth/google', $body, $this->signed('POST', '/api/auth/google', $body, ['purpose' => 'provision']))->assertCreated()->assertJsonPath('role', 'admin')->assertJsonPath('status', 'approved');
        $body['sub'] = 'unverified'; $body['email_verified'] = false;
        $this->postJson('/api/auth/google', $body, $this->signed('POST', '/api/auth/google', $body, ['purpose' => 'provision']))->assertUnprocessable();
    }

    public function test_pending_wrong_role_and_revoked_accounts_are_denied_on_every_request(): void
    {
        $account = \App\Models\StaffAccount::create(['google_sub'=>'staff', 'email'=>'staff@example.com', 'name'=>'Staff', 'status'=>'pending']);
        $headers = $this->signed('GET', '/api/orders', [], ['purpose'=>'staff', 'sub'=>'staff']);
        $this->getJson('/api/orders', $headers)->assertForbidden();
        $account->update(['status'=>'approved', 'role'=>'cashier']);
        $this->getJson('/api/orders', $headers)->assertOk();
        $this->patchJson('/api/stock', [], $this->signed('PATCH', '/api/stock', [], ['purpose'=>'staff', 'sub'=>'staff']))->assertForbidden();
        $account->update(['status'=>'disabled']);
        $this->getJson('/api/orders', $headers)->assertForbidden();
        $this->getJson('/api/orders', ['X-Staff-Identity'=>'fabricated.signature'])->assertUnauthorized();
    }

    public function test_admin_can_manage_accounts_but_cannot_remove_last_admin(): void
    {
        $admin = \App\Models\StaffAccount::create(['google_sub'=>'admin', 'email'=>'admin@example.com', 'name'=>'Admin', 'status'=>'approved', 'role'=>'admin']);
        $pending = \App\Models\StaffAccount::create(['google_sub'=>'pending', 'email'=>'pending@example.com', 'name'=>'Pending', 'status'=>'pending']);
        $this->getJson('/api/accounts', $this->signed('GET','/api/accounts',[],['purpose'=>'staff','sub'=>'admin']))->assertOk()->assertJsonCount(2);
        $body = ['id'=>$pending->id, 'status'=>'approved', 'role'=>'cashier'];
        $this->patchJson('/api/accounts', $body, $this->signed('PATCH','/api/accounts',$body,['purpose'=>'staff','sub'=>'admin']))->assertOk()->assertJsonPath('role','cashier');
        $body = ['id'=>$admin->id, 'status'=>'disabled', 'role'=>'admin'];
        $this->patchJson('/api/accounts', $body, $this->signed('PATCH','/api/accounts',$body,['purpose'=>'staff','sub'=>'admin']))->assertStatus(409);

        $superAdmin = \App\Models\StaffAccount::create(['google_sub'=>'super-sub', 'email'=>'ikbalgsr46@gmail.com', 'name'=>'Super Admin', 'status'=>'approved', 'role'=>'admin']);
        $demoteSuper = ['id'=>$superAdmin->id, 'status'=>'disabled', 'role'=>'admin'];
        $this->patchJson('/api/accounts', $demoteSuper, $this->signed('PATCH','/api/accounts',$demoteSuper,['purpose'=>'staff','sub'=>'admin']))->assertForbidden();

        // A pending bootstrap admin account (e.g. registered before being listed) can be approved via PATCH and resolves to admin role.
        $pendingBootstrap = \App\Models\StaffAccount::create(['google_sub'=>'sopian-sub', 'email'=>'msopianm12@gmail.com', 'name'=>'Muhamad Sopian Maulana', 'status'=>'pending', 'role'=>null]);
        $approvePendingBootstrap = ['id'=>$pendingBootstrap->id, 'status'=>'approved', 'role'=>'cashier'];
        $this->patchJson('/api/accounts', $approvePendingBootstrap, $this->signed('PATCH','/api/accounts',$approvePendingBootstrap,['purpose'=>'staff','sub'=>'admin']))
            ->assertOk()
            ->assertJsonPath('status', 'approved')
            ->assertJsonPath('role', 'admin');
        $demoteApprovedBootstrap = ['id'=>$pendingBootstrap->id, 'status'=>'approved', 'role'=>'cashier'];
        $this->patchJson('/api/accounts', $demoteApprovedBootstrap, $this->signed('PATCH','/api/accounts',$demoteApprovedBootstrap,['purpose'=>'staff','sub'=>'admin']))->assertForbidden();

        $this->getJson('/api/accounts', $this->signed('GET','/api/accounts',[],['purpose'=>'staff','sub'=>'pending']))->assertForbidden();
        $this->getJson('/api/auth/me', $this->signed('GET','/api/auth/me',[],['purpose'=>'staff','sub'=>'pending']))->assertOk()->assertJsonPath('role','cashier');
    }

    public function test_customer_can_track_single_order_but_cannot_access_global_orders(): void
    {
        $order = \App\Models\Order::create([
            'public_id' => 'ORD-01ARZ3NDEKTSV4RRFFQ69G5FAV',
            'ticket_number' => 'T-001',
            'source' => 'Takeaway',
            'customer_name' => 'Budi',
            'status' => 'COOKING',
            'payment_method' => 'qris',
            'payment_status' => 'PENDING',
            'total_amount' => 25000,
            'subtotal' => 25000,
            'service_fee' => 0,
            'tax_amount' => 0,
        ]);

        // Direct /api/orders without id is unauthorized
        $this->getJson('/api/orders')->assertUnauthorized();
        $this->getJson('/api/orders?status=active')->assertUnauthorized();

        // Only the unguessable public ID permits anonymous customer tracking.
        $this->getJson('/api/orders?id=T-001')->assertUnauthorized();
        $this->getJson('/api/orders?id='.$order->public_id)->assertOk()->assertJsonPath('ticketNumber', 'T-001');
    }

    public function test_direct_backend_cannot_read_global_orders_or_mutate_staff_resources(): void
    {
        $this->getJson('/api/orders')->assertUnauthorized();
        $this->patchJson('/api/orders', [])->assertUnauthorized();
        $this->patchJson('/api/stock', [])->assertUnauthorized();
        $this->patchJson('/api/tables', [])->assertUnauthorized();
        $this->postJson('/api/accounts', [])->assertUnauthorized();
        $this->patchJson('/api/accounts/password', [])->assertUnauthorized();
        $this->postJson('/api/auth/credentials', [])->assertUnauthorized();
    }

    public function test_admin_creates_local_staff_with_hidden_hash_role_checks_and_reset_password(): void
    {
        $admin = \App\Models\StaffAccount::create([
            'google_sub' => 'admin-sub',
            'email' => 'admin@example.com',
            'auth_provider' => 'google',
            'name' => 'Admin',
            'status' => 'approved',
            'role' => 'admin',
        ]);

        // Reject weak password and invalid username
        $badPayload = ['name' => 'Kasir', 'username' => 'a!', 'password' => '123', 'role' => 'cashier'];
        $this->postJson('/api/accounts', $badPayload, $this->signed('POST', '/api/accounts', $badPayload, ['purpose' => 'staff', 'sub' => 'admin-sub']))
            ->assertUnprocessable();

        // Admin creates local cashier account
        $createBody = ['name' => 'Kasir Andi', 'username' => 'kasir_andi', 'password' => 'Rahasia123!', 'role' => 'cashier', 'email' => 'andi@outlet.id'];
        $created = $this->postJson('/api/accounts', $createBody, $this->signed('POST', '/api/accounts', $createBody, ['purpose' => 'staff', 'sub' => 'admin-sub']))
            ->assertCreated()
            ->assertJsonPath('username', 'kasir_andi')
            ->assertJsonPath('auth_provider', 'local')
            ->assertJsonPath('status', 'approved')
            ->assertJsonPath('role', 'cashier')
            ->assertJsonMissingPath('password')
            ->assertJsonMissingPath('google_sub');

        $cashierId = $created->json('id');

        // Duplicate username rejected
        $this->postJson('/api/accounts', $createBody, $this->signed('POST', '/api/accounts', $createBody, ['purpose' => 'staff', 'sub' => 'admin-sub']))
            ->assertUnprocessable();

        // Password is stored hashed, never plaintext
        $dbRow = \App\Models\StaffAccount::findOrFail($cashierId);
        $this->assertNotEquals('Rahasia123!', $dbRow->password);
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('Rahasia123!', $dbRow->password));

        // Cashier cannot create accounts or reset passwords
        $this->postJson('/api/accounts', $createBody, $this->signed('POST', '/api/accounts', $createBody, ['purpose' => 'staff', 'sub' => 'local:'.$cashierId]))
            ->assertForbidden();
        $resetBody = ['id' => $cashierId, 'password' => 'BaruMantap99!'];
        $this->patchJson('/api/accounts/password', $resetBody, $this->signed('PATCH', '/api/accounts/password', $resetBody, ['purpose' => 'staff', 'sub' => 'local:'.$cashierId]))
            ->assertForbidden();

        // Google account refuses local password reset
        $googleReset = ['id' => $admin->id, 'password' => 'BaruMantap99!'];
        $this->patchJson('/api/accounts/password', $googleReset, $this->signed('PATCH', '/api/accounts/password', $googleReset, ['purpose' => 'staff', 'sub' => 'admin-sub']))
            ->assertUnprocessable();

        // Local cashier credentials login requires signed HMAC purpose=credentials_login
        $loginBody = ['username' => 'kasir_andi', 'password' => 'Rahasia123!', 'client_ip' => '127.0.0.1'];
        $this->postJson('/api/auth/credentials', $loginBody, $this->signed('POST', '/api/auth/credentials', $loginBody, ['purpose' => 'staff', 'sub' => 'admin-sub']))
            ->assertForbidden();

        $this->postJson('/api/auth/credentials', $loginBody, $this->signed('POST', '/api/auth/credentials', $loginBody, ['purpose' => 'credentials_login']))
            ->assertOk()
            ->assertJsonPath('sub', 'local:'.$cashierId)
            ->assertJsonPath('account.role', 'cashier')
            ->assertJsonMissingPath('account.password')
            ->assertJsonMissingPath('account.google_sub');

        // Local sub works with StaffIdentity role guards & /auth/me
        $this->getJson('/api/auth/me', $this->signed('GET', '/api/auth/me', [], ['purpose' => 'staff', 'sub' => 'local:'.$cashierId]))
            ->assertOk()
            ->assertJsonMissingPath('password');
        $this->getJson('/api/orders', $this->signed('GET', '/api/orders', [], ['purpose' => 'staff', 'sub' => 'local:'.$cashierId]))
            ->assertOk();
        $this->patchJson('/api/stock', [], $this->signed('PATCH', '/api/stock', [], ['purpose' => 'staff', 'sub' => 'local:'.$cashierId]))
            ->assertForbidden();

        // Admin resets password -> old rejected, new accepted
        $this->patchJson('/api/accounts/password', $resetBody, $this->signed('PATCH', '/api/accounts/password', $resetBody, ['purpose' => 'staff', 'sub' => 'admin-sub']))
            ->assertOk();
        $this->postJson('/api/auth/credentials', $loginBody, $this->signed('POST', '/api/auth/credentials', $loginBody, ['purpose' => 'credentials_login']))
            ->assertUnauthorized()
            ->assertJsonPath('message', 'Username atau password salah.');
        $newLogin = ['username' => 'kasir_andi', 'password' => 'BaruMantap99!', 'client_ip' => '127.0.0.1'];
        $this->postJson('/api/auth/credentials', $newLogin, $this->signed('POST', '/api/auth/credentials', $newLogin, ['purpose' => 'credentials_login']))
            ->assertOk();

        // Disabling immediately revokes both active session and credentials login
        $disableBody = ['id' => $cashierId];
        $this->deleteJson('/api/accounts', $disableBody, $this->signed('DELETE', '/api/accounts', $disableBody, ['purpose' => 'staff', 'sub' => 'admin-sub']))
            ->assertOk();
        $this->getJson('/api/orders', $this->signed('GET', '/api/orders', [], ['purpose' => 'staff', 'sub' => 'local:'.$cashierId]))
            ->assertForbidden();
        $this->postJson('/api/auth/credentials', $newLogin, $this->signed('POST', '/api/auth/credentials', $newLogin, ['purpose' => 'credentials_login']))
            ->assertForbidden();

        // Google provision cannot hijack email belonging to a local account
        $googleHijack = ['sub' => 'evil-google', 'email' => 'andi@outlet.id', 'email_verified' => true, 'name' => 'Evil'];
        $this->postJson('/api/auth/google', $googleHijack, $this->signed('POST', '/api/auth/google', $googleHijack, ['purpose' => 'provision']))
            ->assertStatus(409);

        // Rate limit: 5 failed attempts allowed (401), 6th blocked (429)
        \Illuminate\Support\Facades\RateLimiter::clear('staff-cred-login:'.hash('sha256', 'unknown_user|10.0.0.99'));
        $badLogin = ['username' => 'unknown_user', 'password' => 'WrongPass1!', 'client_ip' => '10.0.0.99'];
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/credentials', $badLogin, $this->signed('POST', '/api/auth/credentials', $badLogin, ['purpose' => 'credentials_login']))
                ->assertUnauthorized()
                ->assertJsonPath('message', 'Username atau password salah.');
        }
        $this->postJson('/api/auth/credentials', $badLogin, $this->signed('POST', '/api/auth/credentials', $badLogin, ['purpose' => 'credentials_login']))
            ->assertStatus(429);

        // Admin index listing never exposes password hashes
        $list = $this->getJson('/api/accounts', $this->signed('GET', '/api/accounts', [], ['purpose' => 'staff', 'sub' => 'admin-sub']))
            ->assertOk();
        foreach ($list->json() as $row) {
            $this->assertArrayNotHasKey('password', $row);
            $this->assertArrayNotHasKey('google_sub', $row);
        }
    }

    public function test_admin_can_edit_staff_identity_fields_with_validation(): void
    {
        $admin = \App\Models\StaffAccount::create([
            'google_sub' => 'edit-admin-sub',
            'email' => 'edit-admin@example.com',
            'auth_provider' => 'google',
            'name' => 'Admin Utama',
            'status' => 'approved',
            'role' => 'admin',
        ]);
        $local = \App\Models\StaffAccount::create([
            'username' => 'kasir_satu',
            'password' => \Illuminate\Support\Facades\Hash::make('Rahasia123!'),
            'email' => 'kasir1@outlet.id',
            'auth_provider' => 'local',
            'name' => 'Kasir Satu',
            'status' => 'approved',
            'role' => 'cashier',
        ]);
        $other = \App\Models\StaffAccount::create([
            'username' => 'dapur_satu',
            'password' => \Illuminate\Support\Facades\Hash::make('Rahasia123!'),
            'email' => 'dapur1@outlet.id',
            'auth_provider' => 'local',
            'name' => 'Dapur Satu',
            'status' => 'approved',
            'role' => 'kitchen',
        ]);

        // Update name, username, email, and role of local account
        $editBody = [
            'id' => $local->id,
            'status' => 'approved',
            'role' => 'kitchen',
            'name' => 'Kasir Senior',
            'username' => 'kasir.senior',
            'email' => 'senior@outlet.id',
        ];
        $this->patchJson('/api/accounts', $editBody, $this->signed('PATCH', '/api/accounts', $editBody, ['purpose' => 'staff', 'sub' => 'edit-admin-sub']))
            ->assertOk()
            ->assertJsonPath('name', 'Kasir Senior')
            ->assertJsonPath('username', 'kasir.senior')
            ->assertJsonPath('email', 'senior@outlet.id')
            ->assertJsonPath('role', 'kitchen');

        // Duplicate username rejected (422)
        $dupUser = [
            'id' => $local->id,
            'status' => 'approved',
            'role' => 'kitchen',
            'username' => $other->username,
        ];
        $this->patchJson('/api/accounts', $dupUser, $this->signed('PATCH', '/api/accounts', $dupUser, ['purpose' => 'staff', 'sub' => 'edit-admin-sub']))
            ->assertUnprocessable();

        // Duplicate email rejected (422)
        $dupEmail = [
            'id' => $local->id,
            'status' => 'approved',
            'role' => 'kitchen',
            'email' => $other->email,
        ];
        $this->patchJson('/api/accounts', $dupEmail, $this->signed('PATCH', '/api/accounts', $dupEmail, ['purpose' => 'staff', 'sub' => 'edit-admin-sub']))
            ->assertUnprocessable();

        // Clearing username on local account rejected (422)
        $emptyLocalUser = [
            'id' => $local->id,
            'status' => 'approved',
            'role' => 'kitchen',
            'username' => '',
        ];
        $this->patchJson('/api/accounts', $emptyLocalUser, $this->signed('PATCH', '/api/accounts', $emptyLocalUser, ['purpose' => 'staff', 'sub' => 'edit-admin-sub']))
            ->assertUnprocessable();

        // Clearing email on Google account rejected (422)
        $emptyGoogleEmail = [
            'id' => $admin->id,
            'status' => 'approved',
            'role' => 'admin',
            'name' => 'Admin Updated',
            'email' => '',
        ];
        $this->patchJson('/api/accounts', $emptyGoogleEmail, $this->signed('PATCH', '/api/accounts', $emptyGoogleEmail, ['purpose' => 'staff', 'sub' => 'edit-admin-sub']))
            ->assertUnprocessable();
    }
}
