# PRD — Backend SPK Penentuan Penerima Bantuan Sosial Kampung Bulak Amah

> **Status:** Kontrak Produk Backend v1.0 · **Stack:** Node.js + Express.js + MySQL (Tanpa ORM / `mysql2`)  
> **Pemilik:** Pemerintah Kampung Bulak Amah · **Referensi Skema:** `database/spk_bansos_bulak_amah.sql`

## 1. Ringkasan & Tujuan Backend
Backend REST API ini bertugas menyediakan persistensi data MySQL, autentikasi & otorisasi berbasis peran (RBAC), validasi server-side, kalkulasi **Simple Additive Weighting (SAW)** yang deterministik dan auditable, manajemen berkas persyaratan warga, pencatatan audit log append-only, serta orkestrasi pencadangan data untuk frontend React + Vite SPK Bansos Kampung Bulak Amah.

### Tujuan Utama
1. Menggantikan penyimpanan sementara (`localStorage` / seed statis) pada frontend menjadi layanan REST API `/api/v1` yang persisten di MySQL.
2. Menjamin keamanan data warga (masking NIK, otorisasi per peran/objek, proteksi endpoint sensitif).
3. Menjamin integritas proses SPK SAW: hanya kandidat `VERIFIED` dengan penilaian `VALID` lengkap yang dapat dihitung, hasil run bersifat *immutable*, dan keputusan final harus disahkan oleh pejabat berwenang.
4. Mempertahankan jejak audit lengkap untuk setiap perubahan data penting, eksekusi hitung, persetujuan, dan ekspor laporan.

## 2. Aktor & Hak Akses (RBAC)
Mengacu pada tabel `users` dan `user_permissions` di `database/spk_bansos_bulak_amah.sql`:

| Role | Permission Utama | Hak & Batasan Backend |
|---|---|---|
| `SUPER_ADMIN` | `all`, `user.manage`, `criteria.edit`, `backup.trigger`, `decision.approve`, `decision.reject` | Akses penuh sistem, manajemen pengguna/role, backup; tetap dilarang mengubah hasil run historis maupun menghapus audit log. |
| `OPERATOR` | `resident.manage`, `candidate.manage`, `assessment.input`, `saw.run` | CRUD warga & berkas, daftarkan calon, input nilai matriks, jalankan hitung SAW; dilarang menyetujui keputusan final atau mengelola akun user. |
| `VERIFIER` | `verification.review`, `resident.read`, `candidate.read` | Tinjau dokumen persyaratan dan tetapkan status verifikasi (`VERIFIED`, `REVISION_REQUIRED`, `REJECTED`); dilarang mengubah bobot kriteria atau mengesahkan penerima. |
| `APPROVER` | `decision.approve`, `decision.reject`, `report.read` | Meninjau hasil ranking & kuota, mengesahkan/menolak/cadangkan penerima dengan alasan & nomor SK resmi; dilarang memanipulasi nilai penilaian atau bobot SAW. |
| `AUDITOR` | `audit.read`, `report.read`, `history.read` | Akses *read-only* terhadap laporan resmi, riwayat seleksi, dan `audit_logs`. |

## 3. Ruang Lingkup Fitur Backend

| # | Modul | Kebutuhan Fungsional Backend | Tabel MySQL Terkait |
|---:|---|---|---|
| 1 | **Auth & Session** | Login (`email` + `password` verifikasi hash), info profil sesi aktif (`/auth/me`), logout/invalidasi token atau sesi, rate limit percobaan login. | `users`, `user_permissions` |
| 2 | **Dashboard Ringkasan** | Agregasi statistik warga, progres verifikasi calon, status periode aktif, sisa kuota per program (Sembako, PKH, PBI-JK), dan top ranking terbaru. | `residents`, `candidate_applications`, `selection_periods`, `calculation_results` |
| 3 | **Data Warga & DTKS** | CRUD warga, pencarian berbasis nama/RT-RW/desil/hash NIK, pembaruan Desil DTKS (1–10), serta validasi kelengkapan data. | `residents` |
| 4 | **Berkas Persyaratan** | Upload, daftar metadata, preview/download terotorisasi, dan hapus berkas (`KK`, `KTP`, `RUMAH`, `SURAT_RT`) dengan pembaruan `document_count` otomatis dalam transaksi. | `resident_documents`, `residents` |
| 5 | **Calon Penerima** | Pendaftaran warga ke periode seleksi aktif dengan pencegahan duplikasi (`UNIQUE(resident_id, period_id)`). | `candidate_applications` |
| 6 | **Verifikasi Calon** | Penetapan status verifikasi (`PENDING`, `VERIFIED`, `REVISION_REQUIRED`, `REJECTED`) beserta catatan wajib saat revisi/penolakan dan cap waktu + petugas. | `candidate_applications`, `audit_logs` |
| 7 | **Kriteria & Subkriteria** | CRUD kriteria (`code`, `name`, `type` BENEFIT/COST, `weight`, `unit`, `scale_min`, `scale_max`) dan aturan subkriteria; validasi total bobot harus tepat `1.00` sebelum eksekusi SAW. | `criteria`, `subcriteria_rules` |
| 8 | **Periode & Kuota** | CRUD periode seleksi, pembagian kuota (`sembako`, `pkh`, `pbijk`), aktivasi periode (hanya boleh 1 periode `ACTIVE`), serta penutupan (`CLOSED` + `locked_at`). | `selection_periods` |
| 9 | **Penilaian (Matriks $X_{ij}$)** | Simpan dan perbarui nilai penilaian per calon dan kode kriteria (`DRAFT` / `VALID` / `INVALID`), menolak nilai kosong atau non-positif pada kriteria `COST`. | `assessments` |
| 10 | **Perhitungan SAW** | Eksekusi kalkulasi SAW murni & deterministik terhadap kandidat `VERIFIED` berpenilaian lengkap, menghasilkan `calculation_runs` (immutable) dan `calculation_results` (decimal, fraksi eksak, rank, status kuota, program). | `calculation_runs`, `calculation_results` |
| 11 | **Keputusan & Pengesahan** | Pencatatan persetujuan/penolakan/waitlist (`APPROVED`, `REJECTED`, `WAITLIST`) lengkap dengan `decree_number` dan `decision_reason` wajib oleh `APPROVER` / `SUPER_ADMIN`. | `approval_decisions`, `calculation_runs` |
| 12 | **Laporan Resmi & Ekspor** | Query laporan resmi berbasis view `v_laporan_resmi_penerima_bansos` serta pencatatan event audit setiap kali ekspor/cetak dilakukan. | `v_laporan_resmi_penerima_bansos`, `audit_logs` |
| 13 | **Manajemen Pengguna** | CRUD pengguna dan pembaruan hak akses (`user_permissions`) khusus `SUPER_ADMIN`, serta fitur aktif/nonaktif akun. | `users`, `user_permissions` |
| 14 | **Audit Log** | Pencatatan event penting secara *append-only* dan query terfilter/paginasi bagi `AUDITOR` / `SUPER_ADMIN`. | `audit_logs` |
| 15 | **Backup & Health** | Pencatatan metadata job backup dan hasil uji restore pada `backup_jobs`, serta endpoint `/health/live` dan `/health/ready` (cek koneksi `SELECT 1` ke MySQL). | `backup_jobs` |

## 4. Aturan Bisnis SAW & Integritas Data (Wajib)
1. **Formula Normalisasi:**
   - Kriteria `BENEFIT`: $r_{ij} = \frac{x_{ij}}{\max(x_j)}$
   - Kriteria `COST`: $r_{ij} = \frac{\min(x_j)}{x_{ij}}$ (nilai $x_{ij}$ wajib $> 0$)
2. **Nilai Preferensi:** $V_i = \sum_{j=1}^{n} (w_j \times r_{ij})$, total bobot $\sum w_j = 1.00$.
3. **Gerbang Kelayakan:** Kandidat dengan `verification_status != 'VERIFIED'` atau memiliki minimal satu kriteria wajib yang kosong (`NULL`/kosong) atau berstatus `INVALID`/`DRAFT` wajib masuk daftar pengecualian (*excluded*) dan tidak boleh masuk ke peringkat resmi.
4. **Immutability:** `calculation_runs` dan `calculation_results` yang sudah tercipta tidak boleh diubah (*immutable*). Jika ada perbaikan nilai atau bobot, sistem membuat `calculation_runs` baru.
5. **Pemisahan Rekomendasi vs Keputusan:** Peringkat SAW hanya menghasilkan rekomendasi (`within_quota`, `allocated_program`); status sah penerima baru terbentuk setelah record `approval_decisions` dibuat oleh `APPROVER` atau `SUPER_ADMIN`.

## 5. Kebutuhan Non-Fungsional
- **Keamanan:** CORS allowlist, HTTP security headers (`helmet`), rate limiting pada `/auth/login`, parameterized query MySQL (`?`), validasi payload Zod, dan tidak membocorkan stack trace di mode produksi.
- **Zona Waktu & Presisi:** Timestamp disimpan dalam UTC / format konsisten MySQL `DATETIME`; nilai preferensi disimpan dengan presisi `DECIMAL(10,6)` dan fraksi eksak (`VARCHAR(32)`).
- **Kinerja:** Penggunaan connection pool `mysql2` serta indeks pada kolom pencarian utama (`desil`, `address_rt_rw`, `verification_status`, `occurred_at`).

## 6. Acceptance Criteria Backend MVP
1. Seluruh endpoint pada `docs/API_SPECH.md` berjalan dengan koneksi MySQL tanpa ORM (`mysql2/promise`).
2. Tidak ada query SQL yang rentan terhadap SQL Injection (100% menggunakan placeholder `?`).
3. Uji integrasi membuktikan role tidak berizin menerima HTTP `403 Forbidden` (default-deny).
4. Perhitungan SAW melalui API menghasilkan peringkat dan fraksi eksak yang identik dengan domain murni (`19/20`, `193/300`, `21/40`, `99/200` pada dataset seed).
5. `audit_logs` tercatat otomatis pada aksi sensitif (login, verifikasi, perubahan kriteria, eksekusi SAW, approval, user management, ekspor) dan tidak memiliki endpoint ubah/hapus.
