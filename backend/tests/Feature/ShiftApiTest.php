<?php

namespace Tests\Feature;

use App\Models\Shift;
use App\Models\StaffAccount;
use Database\Seeders\RestaurantSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ShiftApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RestaurantSeeder::class);
        config(['staff.secret' => str_repeat('s', 64)]);

        StaffAccount::create([
            'google_sub' => 'cashier-a',
            'email' => 'cashier-a@example.com',
            'name' => 'Andi Pagi',
            'status' => 'approved',
            'role' => 'cashier',
        ]);
        StaffAccount::create([
            'google_sub' => 'cashier-b',
            'email' => 'cashier-b@example.com',
            'name' => 'Budi Malam',
            'status' => 'approved',
            'role' => 'cashier',
        ]);
        StaffAccount::create([
            'google_sub' => 'kitchen-1',
            'email' => 'kitchen-1@example.com',
            'name' => 'Chef',
            'status' => 'approved',
            'role' => 'kitchen',
        ]);
    }

    private function signed(string $sub, string $method, string $uri, array $body = []): array
    {
        $payload = rtrim(strtr(base64_encode(json_encode([
            'purpose' => 'staff',
            'sub' => $sub,
            'exp' => time() + 30,
            'method' => $method,
            'uri' => $uri,
            'body' => hash('sha256', json_encode($body)),
        ])), '+/', '-_'), '=');

        return ['X-Staff-Identity' => $payload.'.'.hash_hmac('sha256', $payload, config('staff.secret'))];
    }

    public function test_shift_handover_resets_totals_and_records_cash_difference(): void
    {
        // Auth checks: anonymous -> 401, kitchen -> 403
        $this->getJson('/api/shifts')->assertUnauthorized();
        $this->getJson('/api/shifts', $this->signed('kitchen-1', 'GET', '/api/shifts'))->assertForbidden();

        // Initially no active shift
        $this->getJson('/api/shifts', $this->signed('cashier-a', 'GET', '/api/shifts'))
            ->assertOk()
            ->assertJsonPath('activeShift', null)
            ->assertJsonPath('recentShifts', []);

        // Cashier A opens shift with Rp500.000
        $openBody = ['openingCash' => 500000, 'shiftLabel' => 'Shift Pagi'];
        $shiftA = $this->postJson('/api/shifts', $openBody, $this->signed('cashier-a', 'POST', '/api/shifts', $openBody))
            ->assertCreated()
            ->assertJsonPath('shift.cashierName', 'Andi Pagi')
            ->assertJsonPath('shift.shiftLabel', 'Shift Pagi')
            ->assertJsonPath('shift.openingCash', 500000)
            ->assertJsonPath('summary.totalSales', 0)
            ->json('shift');

        // Cannot open a second concurrent shift
        $secondBody = ['openingCash' => 200000];
        $this->postJson('/api/shifts', $secondBody, $this->signed('cashier-b', 'POST', '/api/shifts', $secondBody))
            ->assertUnprocessable();

        // Create 1 Cash (30.800) and 1 QRIS (30.800) order during Shift A
        $cashOrder = [
            'source' => 'Kasir Fisik',
            'tableNumber' => null,
            'paymentMethod' => 'CASH',
            'items' => [['menu_item_id' => 'pos-elon-dark-matter', 'quantity' => 1]],
        ];
        $this->postJson('/api/orders', $cashOrder, $this->signed('cashier-a', 'POST', '/api/orders', $cashOrder))->assertCreated();

        $qrisOrder = [
            'source' => 'Takeaway',
            'tableNumber' => null,
            'paymentMethod' => 'QRIS',
            'items' => [['menu_item_id' => 'takeaway-elon-dark-matter', 'quantity' => 1]],
        ];
        $this->postJson('/api/orders', $qrisOrder)->assertCreated();

        // Active summary shows exact totals
        $this->getJson('/api/shifts', $this->signed('cashier-a', 'GET', '/api/shifts'))
            ->assertOk()
            ->assertJsonPath('activeSummary.totalOrders', 2)
            ->assertJsonPath('activeSummary.cashSales', 30800)
            ->assertJsonPath('activeSummary.qrisSales', 30800)
            ->assertJsonPath('activeSummary.expectedCash', 530800);

        // Cashier A closes shift with Rp525.000 actual cash (short by Rp5.800)
        $closeBody = [
            'id' => $shiftA['id'],
            'actualCash' => 525000,
            'handoverNotes' => 'Kurang uang receh Rp5.800',
        ];
        $this->patchJson('/api/shifts', $closeBody, $this->signed('cashier-a', 'PATCH', '/api/shifts', $closeBody))
            ->assertOk()
            ->assertJsonPath('shift.status', 'closed')
            ->assertJsonPath('shift.expectedCash', 530800)
            ->assertJsonPath('shift.actualCash', 525000)
            ->assertJsonPath('shift.cashDifference', -5800)
            ->assertJsonPath('shift.closedByName', 'Andi Pagi');

        // Re-closing an already closed shift is rejected
        $this->patchJson('/api/shifts', $closeBody, $this->signed('cashier-a', 'PATCH', '/api/shifts', $closeBody))
            ->assertUnprocessable();

        // Wait 1 second? Use backdating on Shift A so Shift B opened_at is strictly after Shift A orders.
        Shift::where('public_id', $shiftA['id'])->update(['opened_at' => now()->subMinutes(10), 'closed_at' => now()->subSeconds(5)]);
        \App\Models\Order::query()->update(['created_at' => now()->subMinutes(5)]);

        // Cashier B opens a new shift -> starts fresh from Rp0 / 0 orders, Shift A remains in recentShifts
        $openB = ['openingCash' => 525000, 'shiftLabel' => 'Shift Malam'];
        $this->postJson('/api/shifts', $openB, $this->signed('cashier-b', 'POST', '/api/shifts', $openB))
            ->assertCreated()
            ->assertJsonPath('shift.cashierName', 'Budi Malam')
            ->assertJsonPath('summary.totalOrders', 0)
            ->assertJsonPath('summary.totalSales', 0)
            ->assertJsonPath('summary.expectedCash', 525000);

        $this->getJson('/api/shifts', $this->signed('cashier-b', 'GET', '/api/shifts'))
            ->assertOk()
            ->assertJsonPath('recentShifts.0.id', $shiftA['id'])
            ->assertJsonPath('recentShifts.0.cashDifference', -5800);
    }
}
