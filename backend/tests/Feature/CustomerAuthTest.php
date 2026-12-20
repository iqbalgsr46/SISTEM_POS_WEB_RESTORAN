<?php

namespace Tests\Feature;

use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Stock;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CustomerAuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['staff.secret' => str_repeat('t', 64)]);
    }

    private function sign(string $method, string $uri, string $body, array $claims): string
    {
        $payload = rtrim(strtr(base64_encode(json_encode([
            ...$claims,
            'exp' => time() + 30,
            'method' => $method,
            'uri' => $uri,
            'body' => hash('sha256', $body),
        ])), '+/', '-_'), '=');

        return $payload.'.'.hash_hmac('sha256', $payload, config('staff.secret'));
    }

    private function signedJson(string $method, string $uri, array $data, array $claims, string $header = 'X-Staff-Identity')
    {
        $body = $method === 'GET' ? '' : json_encode($data);
        $sig = $this->sign($method, $uri, $body, $claims);

        return $this->call($method, $uri, [], [], [], [
            'HTTP_ACCEPT' => 'application/json',
            'CONTENT_TYPE' => 'application/json',
            'HTTP_'.strtoupper(str_replace('-', '_', $header)) => $sig,
        ], $body);
    }

    private function seedSampleMenu(): MenuItem
    {
        $stock = Stock::create(['id' => 'stk-mie-test', 'name' => 'Mie Test', 'category' => 'mie', 'available' => true]);

        return MenuItem::create([
            'channel' => 'takeaway',
            'code' => 'mie-test-01',
            'stock_id' => $stock->id,
            'name' => 'Mie Test Pedas',
            'category_id' => 'mie',
            'category_title' => 'Mie',
            'price' => 15000,
            'station' => 'noodle',
            'sort_order' => 1,
        ]);
    }

    public function test_google_provisioning_forces_customer_role_and_requires_verified_email(): void
    {
        $unverified = $this->signedJson('POST', '/api/customer/google', [
            'sub' => 'g-sub-001',
            'email' => 'fake@example.com',
            'email_verified' => false,
            'name' => 'Fake User',
        ], ['purpose' => 'customer_auth']);
        $unverified->assertStatus(422);

        $res = $this->signedJson('POST', '/api/customer/google', [
            'sub' => 'g-sub-002',
            'email' => 'BUDI@GMAIL.COM',
            'email_verified' => true,
            'name' => 'Budi Santoso',
            'picture' => 'https://lh3.googleusercontent.com/a/avatar-budi',
            'role' => 'admin',
        ], ['purpose' => 'customer_auth']);

        $res->assertStatus(201)->assertJson([
            'name' => 'Budi Santoso',
            'email' => 'budi@gmail.com',
            'emailVerified' => true,
            'avatarUrl' => 'https://lh3.googleusercontent.com/a/avatar-budi',
            'role' => 'CUSTOMER',
        ]);

        $this->assertDatabaseHas('users', [
            'email' => 'budi@gmail.com',
            'google_sub' => 'g-sub-002',
            'role' => 'CUSTOMER',
        ]);

        // Repeat login updates avatar/returns 200 without duplicating user.
        $again = $this->signedJson('POST', '/api/customer/google', [
            'sub' => 'g-sub-002',
            'email' => 'budi@gmail.com',
            'email_verified' => true,
            'name' => 'Budi Santoso',
            'picture' => 'https://lh3.googleusercontent.com/a/avatar-new',
        ], ['purpose' => 'customer_auth']);
        $again->assertStatus(200)->assertJson(['avatarUrl' => 'https://lh3.googleusercontent.com/a/avatar-new']);
        $this->assertSame(1, User::where('email', 'budi@gmail.com')->count());
    }

    public function test_google_linking_resets_unverified_legacy_password_and_isolates_staff(): void
    {
        $legacy = User::create([
            'name' => 'Impostor',
            'email' => 'siti@gmail.com',
            'password' => 'attacker-pass',
            'role' => 'CUSTOMER',
        ]);
        $this->assertNull($legacy->email_verified_at);

        $res = $this->signedJson('POST', '/api/customer/google', [
            'sub' => 'g-sub-siti',
            'email' => 'siti@gmail.com',
            'email_verified' => true,
            'name' => 'Siti Asli',
        ], ['purpose' => 'customer_auth']);
        $res->assertStatus(200)->assertJson([
            'id' => $legacy->id,
            'name' => 'Siti Asli',
            'emailVerified' => true,
            'role' => 'CUSTOMER',
        ]);

        $fresh = $legacy->fresh();
        $this->assertFalse(Hash::check('attacker-pass', $fresh->password));

        // Update profile allows name & WhatsApp phone, never role/email.
        $patch = $this->signedJson('PATCH', '/api/customer/profile', [
            'name' => 'Siti Aminah',
            'phone' => '0813-0000-1111',
            'email' => 'hacked@example.com',
            'role' => 'admin',
        ], ['purpose' => 'customer', 'user_id' => $fresh->id], 'X-Customer-Identity');
        $patch->assertStatus(200)->assertJson([
            'name' => 'Siti Aminah',
            'phone' => '081300001111',
            'email' => 'siti@gmail.com',
            'role' => 'CUSTOMER',
        ]);

        // Customer identity must never access staff endpoints.
        $this->signedJson('GET', '/api/accounts', [], ['purpose' => 'customer', 'user_id' => $fresh->id], 'X-Customer-Identity')
            ->assertStatus(401);
        $this->signedJson('GET', '/api/accounts', [], ['purpose' => 'customer', 'user_id' => $fresh->id], 'X-Staff-Identity')
            ->assertStatus(403);
        $this->signedJson('GET', '/api/orders', [], ['purpose' => 'customer', 'user_id' => $fresh->id], 'X-Staff-Identity')
            ->assertStatus(403);
    }

    public function test_guest_and_customer_orders_are_properly_scoped(): void
    {
        $item = $this->seedSampleMenu();
        $alice = User::create([
            'name' => 'Alice',
            'email' => 'alice@gmail.com',
            'google_sub' => 'g-alice',
            'email_verified_at' => now(),
            'password' => Hash::make('random-secret'),
            'role' => 'CUSTOMER',
        ]);
        $bob = User::create([
            'name' => 'Bob',
            'email' => 'bob@gmail.com',
            'google_sub' => 'g-bob',
            'email_verified_at' => now(),
            'password' => Hash::make('random-secret'),
            'role' => 'CUSTOMER',
        ]);

        $guestRes = $this->postJson('/api/orders', [
            'source' => 'Takeaway',
            'customerName' => 'Tamu',
            'customerPhone' => '0899999999',
            'paymentMethod' => 'QRIS',
            'user_id' => $alice->id,
            'items' => [['menu_item_id' => $item->code, 'quantity' => 1, 'selected_variants' => []]],
        ]);
        $guestRes->assertStatus(201);
        $this->assertNull(Order::where('public_id', $guestRes->json('id'))->value('user_id'));

        $aliceRes = $this->signedJson('POST', '/api/orders', [
            'source' => 'Takeaway',
            'customerName' => 'Alice',
            'customerPhone' => '081111111111',
            'paymentMethod' => 'QRIS',
            'items' => [['menu_item_id' => $item->code, 'quantity' => 2, 'selected_variants' => []]],
        ], ['purpose' => 'customer', 'user_id' => $alice->id], 'X-Customer-Identity');
        $aliceRes->assertStatus(201);
        $this->assertSame($alice->id, Order::where('public_id', $aliceRes->json('id'))->value('user_id'));

        $aliceOrders = $this->signedJson('GET', '/api/customer/orders', [], ['purpose' => 'customer', 'user_id' => $alice->id], 'X-Customer-Identity');
        $aliceOrders->assertStatus(200)->assertJsonCount(1);
        $this->assertSame($aliceRes->json('id'), $aliceOrders->json('0.id'));

        $bobOrders = $this->signedJson('GET', '/api/customer/orders', [], ['purpose' => 'customer', 'user_id' => $bob->id], 'X-Customer-Identity');
        $bobOrders->assertStatus(200)->assertJsonCount(0);
    }
}
