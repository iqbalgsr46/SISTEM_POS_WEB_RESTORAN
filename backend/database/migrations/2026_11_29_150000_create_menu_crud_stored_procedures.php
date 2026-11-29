<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const PROCEDURES = [
        'sp_menu_read',
        'sp_menu_create',
        'sp_menu_update',
        'sp_menu_archive',
    ];

    public function up(): void
    {
        // Stored Procedure MySQL/MariaDB hanya dibuat pada koneksi mysql (dilewati saat testing SQLite)
        if (DB::getDriverName() !== 'mysql') {
            return;
        }

        foreach (self::PROCEDURES as $proc) {
            DB::unprepared("DROP PROCEDURE IF EXISTS {$proc}");
        }

        // [PRESENTASI SP 1/4 - READ] Membaca menu aktif + stok + 7 default fields (dipanggil via: CALL sp_menu_read('dine_in'))
        // 1. SP READ: Membaca daftar menu aktif beserta stok dan 7 default audit fields
        DB::unprepared(<<<'SQL'
CREATE PROCEDURE sp_menu_read(
    IN p_channel VARCHAR(20)
)
BEGIN
    SELECT
        m.id,
        m.channel,
        m.code,
        m.stock_id,
        m.name,
        m.category_id,
        m.category_title,
        m.price,
        m.station,
        COALESCE(s.available, 1) AS available,
        m.CompanyCode,
        m.Status,
        m.IsDeleted,
        m.CreatedBy,
        m.CreatedDate,
        m.LastUpdatedBy,
        m.LastUpdatedDate
    FROM menu_items m
    LEFT JOIN stocks s ON s.id = m.stock_id
    WHERE m.deleted_at IS NULL
      AND COALESCE(m.IsDeleted, 0) = 0
      AND (p_channel IS NULL OR p_channel = '' OR p_channel = 'all' OR m.channel = p_channel)
    ORDER BY m.sort_order ASC, m.id ASC;
END
SQL);

        // [PRESENTASI SP 2/4 - CREATE] Menambah stok & menu baru + otomatis mengisi 7 Default Audit Fields di MySQL
        // 2. SP CREATE: Menambah menu baru sekaligus mengisi 7 Default Audit Fields otomatis
        DB::unprepared(<<<'SQL'
CREATE PROCEDURE sp_menu_create(
    IN p_channel VARCHAR(20),
    IN p_code VARCHAR(80),
    IN p_stock_id VARCHAR(80),
    IN p_name VARCHAR(255),
    IN p_category_id VARCHAR(80),
    IN p_category_title VARCHAR(255),
    IN p_price INT UNSIGNED,
    IN p_station VARCHAR(20),
    IN p_sort_order INT UNSIGNED,
    IN p_actor VARCHAR(64)
)
BEGIN
    DECLARE v_actor VARCHAR(32);
    DECLARE v_now DATETIME;

    SET v_actor = LEFT(COALESCE(NULLIF(TRIM(p_actor), ''), 'admin'), 32);
    SET v_now = UTC_TIMESTAMP();

    INSERT IGNORE INTO stocks (
        id, name, category, available, created_at, updated_at,
        CompanyCode, Status, IsDeleted, CreatedBy, CreatedDate, LastUpdatedBy, LastUpdatedDate
    ) VALUES (
        p_stock_id, TRIM(p_name), p_category_title, 1, v_now, v_now,
        'ELON01', 1, 0, v_actor, v_now, v_actor, v_now
    );

    INSERT INTO menu_items (
        channel, code, stock_id, name, category_id, category_title,
        price, station, sort_order, created_at, updated_at,
        CompanyCode, Status, IsDeleted, CreatedBy, CreatedDate, LastUpdatedBy, LastUpdatedDate
    ) VALUES (
        p_channel, p_code, p_stock_id, TRIM(p_name), p_category_id, p_category_title,
        p_price, p_station, COALESCE(p_sort_order, 0), v_now, v_now,
        'ELON01', 1, 0, v_actor, v_now, v_actor, v_now
    );
END
SQL);

        // [PRESENTASI SP 3/4 - UPDATE] Mengubah nama, harga, & stasiun lintas kanal + memperbarui LastUpdatedBy & LastUpdatedDate
        // 3. SP UPDATE: Mengubah nama, harga & stasiun menu lintas kanal beserta audit LastUpdatedBy & LastUpdatedDate
        DB::unprepared(<<<'SQL'
CREATE PROCEDURE sp_menu_update(
    IN p_id BIGINT UNSIGNED,
    IN p_name VARCHAR(255),
    IN p_price INT UNSIGNED,
    IN p_station VARCHAR(20),
    IN p_actor VARCHAR(64)
)
BEGIN
    DECLARE v_stock_id VARCHAR(80);
    DECLARE v_actor VARCHAR(32);
    DECLARE v_now DATETIME;

    SET v_actor = LEFT(COALESCE(NULLIF(TRIM(p_actor), ''), 'admin'), 32);
    SET v_now = UTC_TIMESTAMP();

    SELECT stock_id INTO v_stock_id
    FROM menu_items
    WHERE id = p_id
    LIMIT 1;

    IF v_stock_id IS NOT NULL AND v_stock_id <> '' THEN
        UPDATE menu_items
        SET name = TRIM(p_name),
            price = p_price,
            station = p_station,
            LastUpdatedBy = v_actor,
            LastUpdatedDate = v_now,
            updated_at = v_now
        WHERE stock_id = v_stock_id
          AND deleted_at IS NULL;

        UPDATE stocks
        SET name = TRIM(p_name),
            LastUpdatedBy = v_actor,
            LastUpdatedDate = v_now,
            updated_at = v_now
        WHERE id = v_stock_id;
    ELSE
        UPDATE menu_items
        SET name = TRIM(p_name),
            price = p_price,
            station = p_station,
            LastUpdatedBy = v_actor,
            LastUpdatedDate = v_now,
            updated_at = v_now
        WHERE id = p_id;
    END IF;
END
SQL);

        // [PRESENTASI SP 4/4 - SOFT DELETE & RESTORE] Dipanggil live oleh MenuController::destroy (1) & ArchiveController::restore (0)
        // 4. SP SOFT DELETE / RESTORE: Mengarsipkan (p_is_deleted = 1) atau memulihkan (p_is_deleted = 0) menu & 7 audit fields
        DB::unprepared(<<<'SQL'
CREATE PROCEDURE sp_menu_archive(
    IN p_id BIGINT UNSIGNED,
    IN p_is_deleted TINYINT,
    IN p_actor VARCHAR(64)
)
BEGIN
    DECLARE v_stock_id VARCHAR(80);
    DECLARE v_actor VARCHAR(32);
    DECLARE v_now DATETIME;

    SET v_actor = LEFT(COALESCE(NULLIF(TRIM(p_actor), ''), 'admin'), 32);
    SET v_now = UTC_TIMESTAMP();

    SELECT stock_id INTO v_stock_id
    FROM menu_items
    WHERE id = p_id
    LIMIT 1;

    IF p_is_deleted = 1 THEN
        UPDATE menu_items
        SET IsDeleted = 1,
            Status = 0,
            deleted_at = v_now,
            LastUpdatedBy = v_actor,
            LastUpdatedDate = v_now,
            updated_at = v_now
        WHERE (v_stock_id IS NOT NULL AND v_stock_id <> '' AND stock_id = v_stock_id AND deleted_at IS NULL)
           OR (id = p_id AND deleted_at IS NULL);
    ELSE
        UPDATE menu_items
        SET IsDeleted = 0,
            Status = 1,
            deleted_at = NULL,
            LastUpdatedBy = v_actor,
            LastUpdatedDate = v_now,
            updated_at = v_now
        WHERE (v_stock_id IS NOT NULL AND v_stock_id <> '' AND stock_id = v_stock_id AND deleted_at IS NOT NULL)
           OR (id = p_id AND deleted_at IS NOT NULL);
    END IF;
END
SQL);
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            return;
        }

        foreach (self::PROCEDURES as $proc) {
            DB::unprepared("DROP PROCEDURE IF EXISTS {$proc}");
        }
    }
};
