<?php

use App\Http\Controllers\AgendaController;
use App\Http\Controllers\ArchiveController;
use App\Http\Controllers\MenuController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\StockController;
use App\Http\Controllers\TableController;
use App\Http\Middleware\RequireLocalDevelopment;
use Illuminate\Support\Facades\Route;

Route::middleware(RequireLocalDevelopment::class)->group(function () {
    Route::post('/auth/google', [\App\Http\Controllers\StaffAuthController::class, 'provision'])->middleware(\App\Http\Middleware\SignedIdentity::class);
    Route::get('/auth/me', [\App\Http\Controllers\StaffAuthController::class, 'me'])->middleware(\App\Http\Middleware\SignedIdentity::class);
    Route::post('/customer/google', [\App\Http\Controllers\CustomerAuthController::class, 'google'])->middleware(\App\Http\Middleware\SignedIdentity::class);
    Route::get('/customer/me', [\App\Http\Controllers\CustomerAuthController::class, 'me'])->middleware(\App\Http\Middleware\CustomerIdentity::class);
    Route::patch('/customer/profile', [\App\Http\Controllers\CustomerAuthController::class, 'updateProfile'])->middleware(\App\Http\Middleware\CustomerIdentity::class);
    Route::get('/customer/orders', [\App\Http\Controllers\CustomerAuthController::class, 'orders'])->middleware(\App\Http\Middleware\CustomerIdentity::class);
    Route::delete('/accounts', [\App\Http\Controllers\StaffAuthController::class, 'destroy'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::get('/accounts', [\App\Http\Controllers\StaffAuthController::class, 'index'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::patch('/accounts', [\App\Http\Controllers\StaffAuthController::class, 'update'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::get('/archive', [ArchiveController::class, 'index'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::post('/archive/restore', [ArchiveController::class, 'restore'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::post('/archive/purge', [ArchiveController::class, 'purge'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::get('/menu', [MenuController::class, 'index']);
    Route::post('/menu', [MenuController::class, 'store'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::delete('/menu', [MenuController::class, 'destroy'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::patch('/menu', [MenuController::class, 'update'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::get('/orders', [OrderController::class, 'index'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin,cashier,kitchen');
    Route::post('/orders', [OrderController::class, 'store']);
    Route::patch('/orders', [OrderController::class, 'update'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin,cashier,kitchen');
    Route::get('/reports', [ReportController::class, 'index'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::patch('/reports/target', [ReportController::class, 'updateTarget'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::post('/reports/simulation', [ReportController::class, 'seedSimulation'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::delete('/reports/simulation', [ReportController::class, 'clearSimulation'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::get('/stock', [StockController::class, 'index']);
    Route::patch('/stock', [StockController::class, 'update'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin,kitchen');
    Route::get('/tables', [TableController::class, 'index']);
    Route::post('/tables', [TableController::class, 'store'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::delete('/tables', [TableController::class, 'destroy'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::patch('/tables', [TableController::class, 'update'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin,cashier');
    Route::get('/agendas', [AgendaController::class, 'index'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::post('/agendas', [AgendaController::class, 'store'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::patch('/agendas/{id}', [AgendaController::class, 'update'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
    Route::delete('/agendas/{id}', [AgendaController::class, 'destroy'])->middleware(\App\Http\Middleware\StaffIdentity::class.':admin');
});
