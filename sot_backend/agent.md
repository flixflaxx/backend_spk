# agent.md — Kontrak Kerja Agen Backend (Express.js + MySQL Tanpa ORM)

## 1. Misi
Membangun layanan Backend REST API untuk **SPK Penentuan Penerima Bantuan Sosial Kampung Bulak Amah (Metode SAW)** menggunakan **Node.js + Express.js + MySQL (`mysql2/promise`) tanpa ORM**, sesuai Source of Truth (SOT) di folder `sot_backend/`.

## 2. Urutan Sumber Kebenaran (Source of Truth)
1. `docs/prd.md` — tujuan, aktor/RBAC, kebutuhan fungsional, aturan bisnis SAW, non-fungsional, dan acceptance criteria backend.
2. `docs/API_SPECH.md` — kontrak endpoint REST `/api/v1`, skema request/response, format error standar, dan aturan otorisasi per route.
3. `docs/implementation_plan.md` — arsitektur folder modular, pola akses `mysql2/promise` tanpa ORM, strategi transaksi SQL, dan tahapan implementasi.
4. `database/spk_bansos_bulak_amah.sql` — skema tabel MySQL (DDL), relasi foreign key, indeks, view laporan, dan data dummy awal.

Jika ditemukan konflik antar dokumen atau ketidakjelasan kebijakan bisnis (seperti perubahan bobot resmi atau aturan tie-break), **hentikan implementasi pada bagian terdampak**, laporkan konflik secara spesifik, dan minta persetujuan sebelum melanjutkan.

## 3. Aturan Teknis Wajib (Express.js + MySQL Tanpa ORM)
- **Tanpa ORM:** Dilarang menggunakan Prisma, Sequelize, TypeORM, Drizzle, atau Knex. Gunakan driver resmi `mysql2/promise` dengan connection pool (`mysql.createPool`).
- **Anti SQL Injection (Parameterized Queries):** Seluruh query SQL wajib menggunakan placeholder `?` (`pool.execute(sql, params)` atau `conn.execute(sql, params)`). Dilarang keras melakukan string concatenation / template literal untuk menyisipkan input pengguna ke dalam query SQL.
- **Transaksi Eksplisit:** Operasi multi-tabel yang bersifat atomik (mis. aktivasi periode, simpan assessment massal, penyimpanan `calculation_runs` + `calculation_results`, pengesahan `approval_decisions` + update status run, pembuatan/penghapusan user + permissions) wajib dibungkus `conn.beginTransaction()`, `conn.commit()`, dan `conn.rollback()` dalam blok `try/catch/finally` dengan `conn.release()`.
- **Pemisahan Layer (Clean Modular Monolith):**
  - `routes/` & `controllers/`: hanya menangani HTTP request/response, validasi input via **Zod**, dan memanggil service. Dilarang menulis query SQL atau rumus SAW di controller.
  - `services/`: orkestrasi logika bisnis, transaksi database, dan pencatatan audit log.
  - `repositories/`: berisi query SQL eksplisit (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) dengan `mysql2/promise`.
  - `domain/saw/`: fungsi murni deterministik (dapat menggunakan ulang `shared/domain/saw/`) tanpa ketergantungan pada Express maupun MySQL.
- **Integritas Data & Auditability:**
  - Jangan pernah menghitung kandidat dengan `verification_status != 'VERIFIED'` atau memiliki nilai kriteria wajib yang kosong/invalid pada run resmi.
  - Jangan mengubah atau menimpa `calculation_runs` dan `calculation_results` historis. Koreksi dilakukan dengan membuat run baru atau pembatalan tercatat.
  - Tabel `audit_logs` bersifat **append-only** dari aplikasi (tidak boleh ada endpoint `UPDATE` atau `DELETE` untuk `audit_logs`).
  - Rekomendasi SAW **bukan** keputusan final; pengesahan (`approval_decisions`) wajib dilakukan secara eksplisit oleh aktor berwenang (`APPROVER` / `SUPER_ADMIN`) disertai alasan keputusan.

## 4. Aturan Keamanan & Privasi Data Warga
- **Default-Deny Authorization:** Setiap endpoint (kecuali `/auth/login` dan `/health/live`) wajib melewati middleware autentikasi dan pemeriksaan hak akses (`requirePermission` / `requireRole`).
- **Validasi Server-Side:** Gunakan `zod` untuk seluruh body, query, dan params request.
- **Perlindungan PII:** Jangan pernah mengembalikan NIK plaintext penuh atau `password_hash` pada response API publik, log server, maupun `audit_logs`. Gunakan `nik_masked` untuk tampilan reguler dan `nik_lookup_hash` untuk pencarian.
- **Password Hashing & Secrets:** Gunakan `bcrypt` atau `argon2` untuk password pengguna. Semua rahasia (`DB_PASSWORD`, `JWT_SECRET` / `SESSION_SECRET`, kunci enkripsi) wajib disimpan di `.env` (didokumentasikan di `.env.example` dengan placeholder, tidak pernah di-commit).
- **Upload Berkas Warga:** Validasi tipe MIME (`image/jpeg`, `image/png`, `application/pdf`), batas ukuran file, simpan di direktori privat di luar folder publik, dan layani unduhan melalui endpoint terotorisasi.

## 5. Perintah Verifikasi Wajib
Sebelum menyatakan sebuah task backend selesai, jalankan dan laporkan hasil sebenarnya:
1. Uji koneksi & migrasi/import skema `database/spk_bansos_bulak_amah.sql` ke MySQL.
2. Unit test domain SAW & validasi schema (`npm test`).
3. Integration test endpoint terhadap database MySQL test.
4. Linter (`npm run lint`) dan pemeriksaan kesehatan endpoint (`/api/v1/health/live`, `/api/v1/health/ready`).

## 6. Stop Conditions
Hentikan pekerjaan dan laporkan ke pemilik proyek jika diminta untuk:
- menyisipkan nilai input user langsung ke string SQL tanpa parameterized query;
- menambahkan ORM atau mengabaikan batasan tanpa ORM;
- melewati pengecekan role/permission atau menonaktifkan `audit_logs`;
- mengekspos NIK asli, dokumen warga, atau database dump lewat endpoint tanpa autentikasi dan otorisasi;
- mengubah hasil `calculation_runs` historis secara in-place.
