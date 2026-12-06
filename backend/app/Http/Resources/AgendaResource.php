<?php

namespace App\Http\Resources;

use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AgendaResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $dateVal = $this->agenda_date instanceof CarbonInterface
            ? $this->agenda_date->format('Y-m-d')
            : substr((string) $this->agenda_date, 0, 10);

        return [
            'id' => $this->id,
            'title' => $this->title,
            'category' => $this->category,
            'agendaDate' => $dateVal,
            'isAllDay' => (bool) $this->is_all_day,
            'startTime' => $this->is_all_day || ! $this->start_time ? null : substr((string) $this->start_time, 0, 5),
            'endTime' => $this->is_all_day || ! $this->end_time ? null : substr((string) $this->end_time, 0, 5),
            'description' => $this->description ?? '',
            'createdBy' => $this->CreatedBy ?? null,
            'createdDate' => $this->CreatedDate ? (string) $this->CreatedDate : null,
            'lastUpdatedBy' => $this->LastUpdatedBy ?? null,
            'lastUpdatedDate' => $this->LastUpdatedDate ? (string) $this->LastUpdatedDate : null,
        ];
    }
}
