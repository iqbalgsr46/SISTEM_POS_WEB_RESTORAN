<?php

namespace App\Http\Controllers;

use App\Http\Resources\AgendaResource;
use App\Models\RestaurantAgenda;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AgendaController extends Controller
{
    private const CATEGORIES = ['promosi', 'event', 'operasional', 'internal'];

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'month' => ['sometimes', 'regex:/^\d{4}-\d{2}$/'],
            'date' => ['sometimes', 'date_format:Y-m-d'],
        ]);

        $query = RestaurantAgenda::query()
            ->where(function ($q) {
                $q->where('IsDeleted', 0)->orWhereNull('IsDeleted');
            })
            ->orderBy('agenda_date')
            ->orderByDesc('is_all_day')
            ->orderBy('start_time')
            ->orderBy('id');

        if (isset($filters['date'])) {
            $query->whereDate('agenda_date', $filters['date']);
        } elseif (isset($filters['month'])) {
            [$year, $month] = array_map('intval', explode('-', $filters['month']));
            $query->whereYear('agenda_date', $year)->whereMonth('agenda_date', $month);
        }

        return response()->json(AgendaResource::collection($query->get()));
    }

    public function store(Request $request): JsonResponse
    {
        $payload = $this->validatePayload($request);
        $agenda = RestaurantAgenda::create($payload);

        return response()->json(new AgendaResource($agenda), 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $agenda = RestaurantAgenda::query()->findOrFail($id);
        $payload = $this->validatePayload($request);
        $agenda->update($payload);

        return response()->json(new AgendaResource($agenda->fresh()));
    }

    public function destroy(int $id): JsonResponse
    {
        $agenda = RestaurantAgenda::query()->findOrFail($id);
        $agenda->delete();

        return response()->json(['message' => 'Agenda berhasil dihapus.']);
    }

    private function validatePayload(Request $request): array
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'category' => ['required', Rule::in(self::CATEGORIES)],
            'agendaDate' => ['required', 'date_format:Y-m-d'],
            'isAllDay' => ['required', 'boolean'],
            'startTime' => ['nullable', 'regex:/^\d{2}:\d{2}(:\d{2})?$/'],
            'endTime' => ['nullable', 'regex:/^\d{2}:\d{2}(:\d{2})?$/'],
            'description' => ['nullable', 'string', 'max:2000'],
        ], [
            'title.required' => 'Nama agenda wajib diisi.',
            'category.required' => 'Kategori agenda wajib dipilih.',
            'agendaDate.required' => 'Tanggal agenda wajib diisi.',
        ]);

        $isAllDay = (bool) $data['isAllDay'];
        $startTime = null;
        $endTime = null;

        if (! $isAllDay) {
            $startRaw = substr((string) ($data['startTime'] ?? ''), 0, 5);
            $endRaw = substr((string) ($data['endTime'] ?? ''), 0, 5);

            if ($startRaw === '' || $endRaw === '') {
                throw ValidationException::withMessages([
                    'startTime' => 'Waktu mulai dan waktu selesai wajib diisi jika bukan sepanjang hari.',
                ]);
            }

            if ($endRaw <= $startRaw) {
                throw ValidationException::withMessages([
                    'endTime' => 'Waktu selesai harus setelah waktu mulai.',
                ]);
            }

            $startTime = $startRaw.':00';
            $endTime = $endRaw.':00';
        }

        return [
            'title' => trim($data['title']),
            'category' => $data['category'],
            'agenda_date' => $data['agendaDate'],
            'is_all_day' => $isAllDay,
            'start_time' => $startTime,
            'end_time' => $endTime,
            'description' => isset($data['description']) ? trim((string) $data['description']) : null,
        ];
    }
}
