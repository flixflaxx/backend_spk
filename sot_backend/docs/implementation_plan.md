# Implementation Plan — Backend SPK Bansos (Express.js + MySQL Tanpa ORM)

> **Stack Utama:** Node.js (>= 20), Express.js, `mysql2/promise` (Raw Parameterized SQL, Tanpa ORM), Zod, Bcrypt, JWT / Secure Session, Multer (Private File Storage).

---

## 1. Struktur Direktori Backend Target

```text
server/
├── .env.example                    # Template environment variables (tanpa secret asli)
├── package.json                    # Dependencies: express, mysql2, zod, bcryptjs, jsonwebtoken, cors, helmet, express-rate-limit, multer, dotenv
└── src/
    ├── app.js                      # Inisialisasi Express app, security middleware, CORS, routing, error handler
    ├── server.js                   # Entrypoint HTTP server & graceful shutdown pool MySQL
    ├── config/
    │   ├── env.js                  # Validasi environment variables saat startup via Zod
    │   └── database.js             # Konfigurasi mysql2.createPool() + helper transaction (withTransaction)
    ├── middlewares/
    │   ├── authMiddleware.js       # Verifikasi token/sesi & muat user + permissions aktif dari MySQL
    │   ├── rbacMiddleware.js       # requirePermission(...) & requireRole(...) (default-deny)
    │   ├── validateMiddleware.js   # Middleware validasi req.body / req.query / req.params menggunakan Zod
    │   ├── uploadMiddleware.js     # Konfigurasi Multer untuk penyimpanan berkas privat warga
    │   └── errorMiddleware.js      # Format error JSON standar + correlation requestId
    ├── domain/
    │   └── saw/                    # Re-use atau adaptasi fungsi murni dari shared/domain/saw/
    ├── modules/
    │   ├── auth/                   # auth.routes.js, auth.controller.js, auth.service.js, auth.repo.js, auth.schema.js
    │   ├── users/                  # CRUD users + user_permissions (transaksi atomik)
    │   ├── residents/              # CRUD residents + dokumen persyaratan (resident_documents)
    │   ├── periods/                # CRUD selection_periods + aktivasi & lock periode
    │   ├── candidates/             # Pendaftaran & verifikasi candidate_applications
    │   ├── criteria/               # CRUD criteria & subcriteria_rules + validasi total bobot = 1.00
    │   ├── assessments/            # Query & upsert matriks penilaian (assessments)
    │   ├── saw/                    # Eksekusi run SAW, penyimpanan calculation_runs & calculation_results
    │   ├── decisions/              # Approval/rejection/waitlist pada approval_decisions
    │   ├── reports/                # Query laporan resmi (v_laporan_resmi_penerima_bansos) & log ekspor
    │   ├── audit/                  # Append-only writer & read-only paginated query untuk audit_logs
    │   └── backup/                 # Metadata backup_jobs & health checks (/health/live, /health/ready)
    └── utils/
        ├── auditLogger.js          # Helper penulisan audit log di dalam/luar transaksi SQL
        ├── crypto.js               # Hash password (bcrypt), mask NIK, lookup hash SHA-256
        └── idGenerator.js          # Generator ID konsisten (mis. prefix + UUID/nanoId)
```

---

## 2. Arsitektur Koneksi MySQL Tanpa ORM (`mysql2/promise`)

### 2.1 Connection Pool & Helper Transaksi (`src/config/database.js`)
Semua modul menggunakan satu connection pool terpusat dengan opsi `decimalNumbers: true`, `namedPlaceholders: false`, dan zona waktu UTC/konsisten:

```js
import mysql from 'mysql2/promise'
import { env } from './env.js'

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true,
})

/**
 * Menjalankan callback di dalam transaksi MySQL yang aman (auto commit / rollback).
 * @template T
 * @param {(conn: import('mysql2/promise').PoolConnection) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function withTransaction(fn) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const result = await fn(conn)
    await conn.commit()
    return result
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
}
```

### 2.2 Aturan Query Repository
- Gunakan `pool.execute(sql, params)` untuk prepared statement agar terhindar dari SQL Injection.
- Untuk klausa `IN (...)` dinamis (mis. filter daftar ID), bangun placeholder `(?, ?, ?)` sesuai panjang array, **bukan** menyisipkan nilai langsung ke string SQL.
- Untuk pagination, pastikan `limit` dan `offset` telah divalidasi sebagai integer positif via Zod sebelum dimasukkan ke parameter query.

---

## 3. Rencana Implementasi Bertahap (Phases)

### Phase 1: Pondasi Aplikasi, Database Pool & Health Check
1. Inisialisasi `server/package.json` dan `.env.example` (`PORT`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, `CORS_ORIGIN`, `UPLOAD_DIR`).
2. Impor `database/spk_bansos_bulak_amah.sql` ke MySQL lokal/staging dan verifikasi seluruh 14 tabel serta view `v_laporan_resmi_penerima_bansos`.
3. Implementasi `config/database.js`, `middlewares/errorMiddleware.js`, serta endpoint `/api/v1/health/live` dan `/api/v1/health/ready` (`SELECT 1`).

### Phase 2: Autentikasi, RBAC & Manajemen Pengguna
1. Implementasi modul `auth`:
   - `POST /api/v1/auth/login` dengan rate limiter, verifikasi `bcrypt.compare`, serta penerbitan JWT / HttpOnly cookie.
   - `GET /api/v1/auth/me` & `POST /api/v1/auth/logout`.
2. Implementasi `authMiddleware.js` & `rbacMiddleware.js` untuk memeriksa status akun (`ACTIVE`) dan `user_permissions` secara real-time di MySQL.
3. Implementasi modul `users`: CRUD user + sinkronisasi `user_permissions` dalam `withTransaction` (khusus `SUPER_ADMIN`), disertai pencatatan `audit_logs`.

### Phase 3: Master Warga, Berkas Persyaratan & Periode Seleksi
1. Implementasi modul `residents`:
   - `GET /api/v1/residents` (paginasi, filter Desil/RT-RW/pencarian nama atau hash NIK).
   - `POST /api/v1/residents` & `PATCH /api/v1/residents/:id` (menghasilkan `nik_masked` dan `nik_lookup_hash` di server).
2. Implementasi upload/preview berkas `resident_documents`:
   - Simpan file ke `UPLOAD_DIR` dengan nama acak terenkripsi/aman.
   - Insert metadata ke `resident_documents` dan update `residents.document_count` dalam satu transaksi SQL.
3. Implementasi modul `periods`:
   - Aktivasi periode (`POST /api/v1/periods/:id/activate`) menggunakan transaksi: set periode lain yang aktif menjadi `CLOSED` atau tolak jika kebijakan mewajibkan penutupan manual, lalu aktifkan periode target.

### Phase 4: Calon Penerima, Verifikasi, Kriteria & Penilaian
1. Implementasi modul `candidates`:
   - Registrasi calon dengan penanganan error `ER_DUP_ENTRY` (`409 Conflict`) untuk constraint `uq_candidate_period`.
   - Verifikasi calon (`POST /api/v1/candidates/:id/verification`) oleh `VERIFIER` / `SUPER_ADMIN` + log audit.
2. Implementasi modul `criteria`:
   - CRUD `criteria` dan `subcriteria_rules` dalam transaksi, disertai endpoint/validasi jumlah bobot `SUM(weight) = 1.00`.
3. Implementasi modul `assessments`:
   - Upsert nilai matriks (`INSERT INTO assessments ... ON DUPLICATE KEY UPDATE ...`) dengan validasi skala & nilai positif untuk kriteria `COST`.

### Phase 5: Mesin Perhitungan SAW, Pengesahan & Laporan Resmi
1. Implementasi modul `saw`:
   - Ambil snapshot periode aktif, kriteria aktif, kandidat periode tersebut, dan seluruh `assessments`.
   - Jalankan fungsi murni `buildCalculationRun(...)` dari `shared/domain/saw/run.js`.
   - Dalam transaksi SQL: simpan 1 baris ke `calculation_runs` dan seluruh hasil peringkat ke `calculation_results` (`preference_decimal`, `preference_fraction`, `rank_position`, `within_quota`, `allocated_program`).
   - Catat event `CALCULATION_RUN_CREATED` ke `audit_logs`.
2. Implementasi modul `decisions`:
   - Simpan keputusan ke `approval_decisions` (wajib `decree_number` dan `decision_reason`) dan perbarui status `calculation_runs.status = 'APPROVED'` dalam transaksi atomik.
3. Implementasi modul `reports`, `audit`, dan `backup`:
   - Query laporan resmi langsung dari view `v_laporan_resmi_penerima_bansos` (join ke run terkait).
   - Endpoint ekspor mencatat audit event `REPORT_EXPORTED`.
   - Endpoint `audit` hanya menyediakan `GET` (read-only).

### Phase 6: Pengujian & Integrasi Frontend
1. Uji integrasi setiap endpoint menggunakan Vitest + Supertest terhadap database MySQL test.
2. Uji keamanan dasar: SQL injection payload, akses lintas role (`403 Forbidden`), akses tanpa token (`401 Unauthorized`), dan verifikasi `audit_logs` append-only.
3. Sambungkan `src/services/` di frontend React agar memanggil `/api/v1/*` dengan fallback/mode demo terpisah.
