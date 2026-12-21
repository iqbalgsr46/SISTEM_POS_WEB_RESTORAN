<?php

namespace Tests\Feature;

use App\Models\MenuItem;
use App\Models\Order;
use App\Models\RestaurantTable;
use App\Models\Stock;
use Database\Seeders\RestaurantSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RestaurantApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RestaurantSeeder::class);
        config(['staff.secret' => str_repeat('r', 64)]);
        \App\Models\StaffAccount::create(['google_sub' => 'test-admin', 'email' => 'test-admin@example.com', 'name' => 'Admin', 'status' => 'approved', 'role' => 'admin']);
    }

    private function staffHeaders(string $method, string $uri, array $body = []): array
    {
        $payload = rtrim(strtr(base64_encode(json_encode(['purpose' => 'staff', 'sub' => 'test-admin', 'exp' => time() + 30, 'method' => $method, 'uri' => $uri, 'body' => hash('sha256', json_encode($body))])), '+/', '-_'), '=');
        return ['X-Staff-Identity' => $payload.'.'.hash_hmac('sha256', $payload, config('staff.secret'))];
    }

    private function staffPatch(string $uri, array $body)
    {
        return $this->patchJson($uri, $body, $this->staffHeaders('PATCH', $uri, $body));
    }

    private function payload(array $overrides = []): array
    {
        return array_replace([
            'source' => 'Dine-In',
            'tableNumber' => 'Meja 07',
            'customerName' => 'Pelanggan Test',
            'paymentMethod' => 'qris',
            'items' => [['menu_item_id' => 'dine_in-elon-dark-matter', 'quantity' => 2, 'selected_variants' => ['Level 2']]],
        ], $overrides);
    }

    public function test_order_uses_database_prices_and_pending_payment_for_customer_cash(): void
    {
        $payload = $this->payload(['paymentMethod' => 'CASH', 'totalAmount' => 1, 'paymentStatus' => 'PAID']);
        $payload['items'][0]['unit_price'] = 1;
        $payload['items'][0]['ready'] = true;
        $order = $this->postJson('/api/orders', $payload)->assertCreated()
            ->assertJsonPath('totalAmount', 61600)
            ->assertJsonPath('paymentStatus', 'PENDING')
            ->assertJsonPath('items.0.price', 28000)
            ->assertJsonPath('items.0.ready', false)
            ->assertJsonPath('tableNumber', '07')->json();

        $this->assertDatabaseHas('orders', ['public_id' => $order['id'], 'total_amount' => 61600, 'payment_status' => 'PENDING']);
        $this->assertDatabaseHas('restaurant_tables', ['number' => '07', 'status' => 'occupied', 'active_ticket' => $order['ticketNumber']]);
        $this->getJson('/api/orders?id='.$order['id'])->assertOk()->assertJsonPath('id', $order['id']);
        $this->getJson('/api/orders?status=active', $this->staffHeaders('GET', '/api/orders?status=active'))->assertOk()->assertJsonCount(1);
    }

    public function test_qris_and_pos_orders_auto_settle_while_customer_cash_requires_cashier_confirmation(): void
    {
        \App\Models\StaffAccount::create(['google_sub' => 'test-cashier', 'email' => 'cashier@example.com', 'name' => 'Kasir', 'status' => 'approved', 'role' => 'cashier']);
        \App\Models\StaffAccount::create(['google_sub' => 'test-kitchen', 'email' => 'kitchen@example.com', 'name' => 'Dapur', 'status' => 'approved', 'role' => 'kitchen']);

        $signRole = function (string $sub, string $method, string $uri, array $body) {
            $payload = rtrim(strtr(base64_encode(json_encode(['purpose' => 'staff', 'sub' => $sub, 'exp' => time() + 30, 'method' => $method, 'uri' => $uri, 'body' => hash('sha256', json_encode($body))])), '+/', '-_'), '=');
            return ['X-Staff-Identity' => $payload.'.'.hash_hmac('sha256', $payload, config('staff.secret'))];
        };

        // QRIS from customer channels auto-settles to PAID without cashier confirmation.
        $qrisOrder = $this->postJson('/api/orders', $this->payload([
            'source' => 'Takeaway',
            'tableNumber' => null,
            'paymentMethod' => 'qris',
            'paymentStatus' => 'PENDING',
            'items' => [['menu_item_id' => 'takeaway-elon-dark-matter', 'quantity' => 1, 'selected_variants' => []]],
        ]))->assertCreated()
            ->assertJsonPath('paymentMethod', 'QRIS')
            ->assertJsonPath('paymentStatus', 'PAID')
            ->json();
        $this->assertDatabaseHas('orders', ['public_id' => $qrisOrder['id'], 'payment_status' => 'PAID']);

        // Anonymous or non-cashier callers cannot spoof Kasir Fisik to mint PAID cash orders.
        $kasirCashBody = $this->payload([
            'source' => 'Kasir Fisik',
            'tableNumber' => null,
            'paymentMethod' => 'cash',
            'items' => [['menu_item_id' => 'pos-elon-dark-matter', 'quantity' => 1, 'selected_variants' => []]],
        ]);
        $this->postJson('/api/orders', $kasirCashBody)->assertUnauthorized();
        $this->postJson('/api/orders', $kasirCashBody, $signRole('test-kitchen', 'POST', '/api/orders', $kasirCashBody))->assertForbidden();

        // Cash at Kasir Fisik auto-settles to PAID because authenticated cashier collects cash directly.
        $posCash = $this->postJson('/api/orders', $kasirCashBody, $signRole('test-cashier', 'POST', '/api/orders', $kasirCashBody))->assertCreated()
            ->assertJsonPath('paymentStatus', 'PAID')
            ->json();
        $this->assertDatabaseHas('orders', ['public_id' => $posCash['id'], 'payment_status' => 'PAID']);

        // Cash from customer channels stays PENDING until cashier or admin confirms payment.
        $customerCash = $this->postJson('/api/orders', $this->payload([
            'source' => 'Takeaway',
            'tableNumber' => null,
            'paymentMethod' => 'cash',
            'items' => [['menu_item_id' => 'takeaway-elon-dark-matter', 'quantity' => 1, 'selected_variants' => []]],
        ]))->assertCreated()
            ->assertJsonPath('paymentStatus', 'PENDING')
            ->json();

        $confirmBody = ['id' => $customerCash['id'], 'paymentStatus' => 'PAID'];
        $this->patchJson('/api/orders', $confirmBody)->assertUnauthorized();
        $this->patchJson('/api/orders', $confirmBody, $signRole('test-kitchen', 'PATCH', '/api/orders', $confirmBody))->assertForbidden();
        $this->patchJson('/api/orders', $confirmBody, $signRole('test-cashier', 'PATCH', '/api/orders', $confirmBody))
            ->assertOk()
            ->assertJsonPath('paymentStatus', 'PAID');
        $this->assertDatabaseHas('orders', ['public_id' => $customerCash['id'], 'payment_status' => 'PAID']);

        // Cancelled customer Cash orders cannot later be marked PAID.
        $cancelledCash = $this->postJson('/api/orders', $this->payload([
            'source' => 'Takeaway',
            'tableNumber' => null,
            'paymentMethod' => 'cash',
            'items' => [['menu_item_id' => 'takeaway-elon-dark-matter', 'quantity' => 1, 'selected_variants' => []]],
        ]))->assertCreated()->json();
        $cancelBody = ['id' => $cancelledCash['id'], 'status' => 'CANCELLED'];
        $this->patchJson('/api/orders', $cancelBody, $signRole('test-cashier', 'PATCH', '/api/orders', $cancelBody))->assertOk();
        $this->patchJson('/api/orders', ['id' => $cancelledCash['id'], 'paymentStatus' => 'PAID'], $signRole('test-cashier', 'PATCH', '/api/orders', ['id' => $cancelledCash['id'], 'paymentStatus' => 'PAID']))
            ->assertUnprocessable();
    }

    public function test_each_channel_uses_its_catalog_and_fees(): void
    {
        $cases = [
            ['Takeaway', 'takeaway-elon-dark-matter', 28000, 0, 2800, 'T-'],
            ['Kios Lobby', 'kios-elon-dark-matter', 28000, 0, 2800, 'K-'],
            ['Kasir Fisik', 'pos-elon-dark-matter', 28000, 0, 2800, 'C-'],
        ];
        foreach ($cases as [$source, $code, $price, $fee, $tax, $prefix]) {
            $body = $this->payload([
                'source' => $source, 'tableNumber' => null,
                'items' => [['menu_item_id' => $code, 'qty' => 1]],
            ]);
            $headers = $source === 'Kasir Fisik' ? $this->staffHeaders('POST', '/api/orders', $body) : [];
            $order = $this->postJson('/api/orders', $body, $headers)->assertCreated()->assertJsonPath('subtotal', $price)
                ->assertJsonPath('serviceFee', $fee)->assertJsonPath('taxAmount', $tax)
                ->assertJsonPath('totalAmount', $price + $fee + $tax)->json();
            $this->assertStringStartsWith($prefix, $order['ticketNumber']);
        }
    }

    public function test_unknown_menu_and_sold_out_menu_leave_no_partial_order(): void
    {
        $this->postJson('/api/orders', $this->payload([
            'items' => [['menu_item_id' => 'dine_in-elon-dark-matter', 'qty' => 1], ['menu_item_id' => 'missing', 'qty' => 1]],
        ]))->assertUnprocessable()->assertJsonValidationErrors('items');

        $this->staffPatch('/api/stock', ['id' => 'elon-dark-matter', 'available' => false])->assertOk();
        $this->postJson('/api/orders', $this->payload())->assertUnprocessable();
        $soldOutPos = $this->payload([
            'source' => 'Kasir Fisik', 'items' => [['menu_item_id' => 'pos-elon-dark-matter', 'qty' => 1]],
        ]);
        $this->postJson('/api/orders', $soldOutPos, $this->staffHeaders('POST', '/api/orders', $soldOutPos))->assertUnprocessable();

        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('order_items', 0);
        $this->assertDatabaseHas('restaurant_tables', ['number' => '07', 'status' => 'available']);
    }

    public function test_invalid_payloads_are_rejected(): void
    {
        foreach ([[], null, 'invalid', [['menu_item_id' => 'dine_in-elon-dark-matter', 'qty' => 0]], [['menu_item_id' => 'dine_in-elon-dark-matter', 'qty' => -1]]] as $items) {
            $this->postJson('/api/orders', $this->payload(['items' => $items]))->assertUnprocessable();
        }
        $this->postJson('/api/orders', $this->payload(['tableNumber' => null]))->assertUnprocessable();
        $this->postJson('/api/orders', $this->payload(['tableNumber' => '999']))->assertUnprocessable();
        $this->postJson('/api/orders', $this->payload(['source' => 'invalid']))->assertUnprocessable();
        $this->postJson('/api/orders', $this->payload(['paymentMethod' => []]))->assertUnprocessable();
        $this->assertDatabaseCount('orders', 0);
    }

    public function test_kitchen_updates_only_readiness_and_order_status(): void
    {
        $order = $this->postJson('/api/orders', $this->payload())->json();
        $item = $order['items'][0];
        $this->staffPatch('/api/orders', ['id' => $order['id'], 'items' => [
            [...$item, 'ready' => true, 'price' => 1, 'qty' => 99],
        ]])->assertOk()->assertJsonPath('items.0.ready', true)
            ->assertJsonPath('items.0.price', 28000)->assertJsonPath('items.0.qty', 2);

        $this->staffPatch('/api/orders', ['id' => $order['id'], 'status' => 'COMPLETED'])->assertUnprocessable();
        $this->staffPatch('/api/orders', ['id' => $order['id'], 'status' => 'READY'])->assertOk();
        $this->staffPatch('/api/orders', ['id' => $order['id'], 'status' => 'COMPLETED'])->assertOk();
        $this->staffPatch('/api/orders', ['id' => $order['id'], 'status' => 'COOKING'])->assertUnprocessable();
        $this->staffPatch('/api/orders', ['id' => $order['id'], 'items' => [['id' => $item['id'], 'ready' => false]]])->assertUnprocessable();
        $this->getJson('/api/orders?status=active', $this->staffHeaders('GET', '/api/orders?status=active'))->assertJsonCount(0);
        $this->assertDatabaseHas('restaurant_tables', ['number' => '07', 'status' => 'cleaning']);
    }

    public function test_items_cannot_be_moved_between_orders_and_updates_roll_back(): void
    {
        $first = $this->postJson('/api/orders', $this->payload())->json();
        $second = $this->postJson('/api/orders', $this->payload())->json();
        $this->staffPatch('/api/orders', ['id' => $first['id'], 'items' => [
            ['id' => $first['items'][0]['id'], 'ready' => true],
            ['id' => $second['items'][0]['id'], 'ready' => true],
        ]])->assertUnprocessable();
        $this->assertDatabaseHas('order_items', ['id' => $first['items'][0]['id'], 'ready' => false]);
    }

    public function test_table_stays_occupied_until_all_orders_are_closed(): void
    {
        $first = $this->postJson('/api/orders', $this->payload())->json();
        $second = $this->postJson('/api/orders', $this->payload())->json();
        $this->assertNotEquals($first['ticketNumber'], $second['ticketNumber']);
        $tableId = RestaurantTable::where('number', '07')->value('id');
        $this->staffPatch('/api/tables', ['id' => $tableId, 'status' => 'available'])->assertUnprocessable();
        $this->staffPatch('/api/orders', ['id' => $first['id'], 'status' => 'CANCELLED'])->assertOk();
        $this->assertDatabaseHas('restaurant_tables', ['number' => '07', 'status' => 'occupied', 'active_ticket' => $second['ticketNumber']]);
        $this->staffPatch('/api/orders', ['id' => $second['id'], 'status' => 'CANCELLED'])->assertOk();
        $this->postJson('/api/orders', $this->payload())->assertUnprocessable();
        $this->staffPatch('/api/tables', ['id' => $tableId, 'status' => 'available'])->assertOk()->assertJsonPath('ticket', null);
    }

    public function test_missing_records_and_invalid_updates_return_expected_errors(): void
    {
        $this->getJson('/api/orders?id=missing', $this->staffHeaders('GET', '/api/orders?id=missing'))->assertNotFound();
        $this->staffPatch('/api/orders', ['id' => 'missing', 'status' => 'READY'])->assertNotFound();
        $this->staffPatch('/api/orders', ['id' => 'missing'])->assertUnprocessable();
        $this->staffPatch('/api/orders', ['id' => 'missing', 'status' => 'BAD'])->assertUnprocessable();
        $this->staffPatch('/api/stock', ['id' => 'missing', 'available' => true])->assertNotFound();
        $this->staffPatch('/api/stock', ['id' => 'elon-dark-matter'])->assertUnprocessable();
        $this->staffPatch('/api/tables', ['id' => 999, 'status' => 'available'])->assertNotFound();
        $this->staffPatch('/api/tables', ['id' => 1, 'status' => 'BAD'])->assertUnprocessable();
    }

    public function test_catalog_and_stock_responses_match_frontend_contract(): void
    {
        $menu = $this->getJson('/api/menu?channel=dine_in')->assertOk()->json();
        $this->assertSame('mie', $menu[0]['id']);
        $this->assertSame('dine_in-elon-dark-matter', $menu[0]['items'][0]['id']);
        $this->assertTrue($menu[0]['items'][0]['available']);
        $this->getJson('/api/tables')->assertOk()->assertJsonCount(30)->assertJsonPath('0.number', '01');
        $this->getJson('/api/stock')->assertOk()->assertJsonStructure([['id', 'name', 'category', 'available']]);
        $this->getJson('/api/menu?channel=invalid')->assertUnprocessable();
    }

    public function test_seeder_is_repeatable_without_resetting_operational_data(): void
    {
        $count = MenuItem::count();
        Stock::findOrFail('elon-dark-matter')->update(['available' => false]);
        MenuItem::where('channel', 'dine_in')->where('code', 'dine_in-elon-dark-matter')->update(['price' => 12000]);
        $this->seed(RestaurantSeeder::class);
        $this->assertSame($count, MenuItem::count());
        $this->assertDatabaseHas('stocks', ['id' => 'elon-dark-matter', 'available' => false]);
        $this->assertDatabaseHas('menu_items', ['channel' => 'dine_in', 'code' => 'dine_in-elon-dark-matter', 'price' => 12000]);
    }

    public function test_operational_api_is_disabled_in_production_until_staff_auth_is_ready(): void
    {
        $this->app->instance('env', 'production');
        config(['staff.secret' => '']);
        $this->getJson('/api/orders')->assertServiceUnavailable();
        $this->postJson('/api/orders', $this->payload())->assertServiceUnavailable();
        $this->assertSame(0, Order::count());

        config(['staff.secret' => str_repeat('s', 64)]);
        $this->getJson('/api/orders')->assertUnauthorized();
        $this->getJson('/api/menu')->assertOk();
    }
}
