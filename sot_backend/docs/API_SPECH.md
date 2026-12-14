# API Specification (`API_SPECH.md`) — Backend SPK Bansos Kampung Bulak Amah

> **Base URL:** `/api/v1` · **Content-Type:** `application/json` (kecuali upload berkas `multipart/form-data`)  
> **Autentikasi:** Bearer Token (JWT) atau Cookie `HttpOnly` Sesi · **Database:** MySQL (`mysql2/promise`, tanpa ORM)

---

## 1. Format Response & Error Standar

### Sukses (Single / Collection)
```json
{
  "data": {},
  "meta": {
    "requestId": "req_01J...",
    "page": 1,
    "limit": 20,
    "total": 10
  }
}
```

### Error Standar
```json
{
  "error": {
    "code": "ASSESSMENT_MISSING",
    "message": "Penilaian calon belum lengkap untuk kriteria wajib.",
    "requestId": "req_01J...",
    "details": [
      { "field": "C3", "issue": "Nilai wajib diisi dan berstatus VALID" }
    ]
  }
}
```

### Kode Status HTTP Utama
- `200 OK` / `201 Created`: Permintaan berhasil.
- `400 Bad Request` / `422 Unprocessable Entity`: Validasi Zod atau aturan domain SAW gagal.
- `401 Unauthorized`: Token/sesi tidak ada, tidak valid, atau kedaluwarsa.
- `403 Forbidden`: Pengguna terautentikasi tetapi tidak memiliki role/permission yang diizinkan.
- `404 Not Found`: Resource tidak ditemukan di MySQL.
- `409 Conflict`: Duplikasi data (mis. email ganda atau warga sudah terdaftar pada periode yang sama).

---

## 2. Daftar Endpoint per Modul

### 2.1 Health Check (`backup` / `system`)
| Method | Path | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/health/live` | Public | Memastikan proses Express berjalan (`{ status: "ok" }`). |
| `GET` | `/health/ready` | Public / Internal | Menjalankan `SELECT 1` ke pool MySQL untuk memastikan koneksi DB siap. |

---

### 2.2 Autentikasi (`auth`)
| Method | Path | Akses | Deskripsi |
|---|---|---|---|
| `POST` | `/auth/login` | Public (Rate-limited) | Validasi `email` & `password` terhadap `users.password_hash`, mengembalikan profil user, daftar `permissions`, dan token sesi. |
| `GET` | `/auth/me` | Authenticated | Mengembalikan data user aktif dan permissions terbaru dari MySQL. |
| `POST` | `/auth/logout` | Authenticated | Mengakhiri sesi/token dan mencatat event logout ke `audit_logs`. |

**Request `POST /auth/login`:**
```json
{
  "email": "admin@bulakamah.desa.id",
  "password": "password123"
}
```

---

### 2.3 Manajemen Pengguna & RBAC (`users`)
| Method | Path | Permission Wajib | Deskripsi |
|---|---|---|---|
| `GET` | `/users` | `user.manage` / `all` | Daftar seluruh pengguna beserta `permissions` (tanpa `password_hash`). |
| `POST` | `/users` | `user.manage` / `all` | Buat akun baru dan simpan hak akses ke `users` & `user_permissions` secara atomik. |
| `PATCH` | `/users/:id` | `user.manage` / `all` | Ubah `display_name`, `role`, `status` (`ACTIVE`/`INACTIVE`), atau daftar `permissions`. |
| `DELETE` | `/users/:id` | `user.manage` / `all` | Hapus atau nonaktifkan akun pengguna (mencegah menghapus diri sendiri). |

---

### 2.4 Master Warga & Berkas Persyaratan (`residents`)
| Method | Path | Permission Wajib | Deskripsi |
|---|---|---|---|
| `GET` | `/residents` | `resident.read` / `resident.manage` / `all` | Daftar warga dengan filter `?search=&desil=&rtRw=&page=&limit=`. Mengembalikan `nikMasked` (tidak pernah NIK plaintext penuh). |
| `GET` | `/residents/:id` | `resident.read` / `resident.manage` / `all` | Detail warga beserta daftar metadata dokumen dari `resident_documents`. |
| `POST` | `/residents` | `resident.manage` / `all` | Tambah warga baru; server menghasilkan `nik_masked` dan `nik_lookup_hash`. |
| `PATCH` | `/residents/:id` | `resident.manage` / `all` | Perbarui profil warga atau tingkat Desil DTKS (`desil`, `desil_label`, `dtks_status`, `poverty_index`, `income_per_capita`, `social_aid_eligibility`). |
| `DELETE` | `/residents/:id` | `resident.manage` / `all` | Hapus data warga (ditolak jika sudah terkait run/keputusan historis). |
| `GET` | `/residents/:id/documents` | `resident.read` / `resident.manage` / `all` | Daftar dokumen persyaratan warga (`KK`, `KTP`, `RUMAH`, `SURAT_RT`). |
| `POST` | `/residents/:id/documents` | `resident.manage` / `all` | Upload berkas (`multipart/form-data`: `docType`, `file`), simpan ke storage privat, dan increment `residents.document_count`. |
| `GET` | `/residents/:id/documents/:docId/download` | `resident.read` / `verification.review` / `all` | Mengunduh/pratinjau file berkas secara terotorisasi dan mencatat audit akses. |
| `DELETE` | `/residents/:id/documents/:docId` | `resident.manage` / `all` | Hapus dokumen dan decrement `residents.document_count` dalam transaksi. |

---

### 2.5 Periode Seleksi & Kuota (`periods`)
| Method | Path | Permission Wajib | Deskripsi |
|---|---|---|---|
| `GET` | `/periods` | Authenticated | Daftar periode seleksi (`selection_periods`) beserta rincian kuota (`sembako`, `pkh`, `pbijk`). |
| `POST` | `/periods` | `all` | Buat periode seleksi baru (status awal `DRAFT`). |
| `PATCH` | `/periods/:id/quota` | `all` | Ubah `quota`, `quota_sembako`, `quota_pkh`, `quota_pbijk` (ditolak jika periode `CLOSED`). |
| `POST` | `/periods/:id/activate` | `all` | Mengaktifkan periode target (memastikan hanya ada satu periode `ACTIVE`). |
| `POST` | `/periods/:id/close` | `all` | Menutup dan mengunci periode (`status = 'CLOSED'`, mengisi `locked_at`). |

---

### 2.6 Calon Penerima & Verifikasi (`candidates`)
| Method | Path | Permission Wajib | Deskripsi |
|---|---|---|---|
| `GET` | `/candidates` | `candidate.read` / `candidate.manage` / `verification.review` / `all` | Daftar calon penerima per `?periodId=&verificationStatus=`, di-join dengan ringkasan `residents`. |
| `POST` | `/candidates` | `candidate.manage` / `all` | Daftarkan `residentId` ke `periodId` (`409 Conflict` jika sudah terdaftar pada periode yang sama). |
| `POST` | `/candidates/:id/verification` | `verification.review` / `all` | Tetapkan `verificationStatus` (`VERIFIED`, `REVISION_REQUIRED`, `REJECTED`) dan `verificationNotes` (wajib saat revisi/tolak). |

**Request `POST /candidates/:id/verification`:**
```json
{
  "verificationStatus": "VERIFIED",
  "verificationNotes": "KK, KTP, dan surat keterangan RT lengkap & valid."
}
```

---

### 2.7 Kriteria SAW & Subkriteria (`criteria`)
| Method | Path | Permission Wajib | Deskripsi |
|---|---|---|---|
| `GET` | `/criteria` | Authenticated | Mengambil seluruh kriteria (`criteria`) beserta daftar aturan subkriteria (`subcriteria_rules`) yang terurut. |
| `POST` | `/criteria` | `criteria.edit` / `all` | Tambah kriteria baru beserta aturan subkriteria awalnya. |
| `PATCH` | `/criteria/:code` | `criteria.edit` / `all` | Ubah nama, tipe (`BENEFIT`/`COST`), bobot (`weight`), satuan, atau rentang skala kriteria. |
| `DELETE` | `/criteria/:code` | `criteria.edit` / `all` | Hapus kriteria (ditolak jika jumlah kriteria menjadi 0). |
| `PUT` | `/criteria/:code/subcriteria` | `criteria.edit` / `all` | Ganti/simpan daftar aturan `subcriteria_rules` untuk kode kriteria tertentu dalam transaksi SQL. |

---

### 2.8 Input Penilaian Matriks $X_{ij}$ (`assessments`)
| Method | Path | Permission Wajib | Deskripsi |
|---|---|---|---|
| `GET` | `/periods/:periodId/assessments` | `assessment.input` / `saw.run` / `report.read` / `all` | Mengambil matriks penilaian seluruh calon pada periode tertentu. |
| `PUT` | `/candidates/:candidateId/assessments` | `assessment.input` / `all` | Menyimpan/memperbarui nilai kriteria untuk seorang calon (`UPSERT` ke `assessments`). |

**Request `PUT /candidates/:candidateId/assessments`:**
```json
{
  "items": [
    { "criterionCode": "C1", "rawValue": "1000000", "status": "VALID" },
    { "criterionCode": "C2", "rawValue": "4", "status": "VALID" },
    { "criterionCode": "C3", "rawValue": "5", "status": "VALID" },
    { "criterionCode": "C4", "rawValue": "2", "status": "VALID" },
    { "criterionCode": "C5", "rawValue": "1", "status": "VALID" },
    { "criterionCode": "C6", "rawValue": "1", "status": "VALID" }
  ]
}
```

---

### 2.9 Perhitungan SAW (`saw`)
| Method | Path | Permission Wajib | Deskripsi |
|---|---|---|---|
| `GET` | `/calculation-runs` | Authenticated | Daftar riwayat eksekusi SAW (`calculation_runs`) per periode. |
| `GET` | `/calculation-runs/:id` | Authenticated | Detail hasil run SAW lengkap dari `calculation_runs` dan `calculation_results` (nilai V decimal, fraksi eksak, peringkat, status kuota, program). |
| `POST` | `/periods/:periodId/calculation-runs` | `saw.run` / `all` | Menjalankan kalkulasi SAW deterministik dari data MySQL terbaru (validasi total bobot = `1.00`, filter kandidat `VERIFIED` berpenilaian lengkap), lalu menyimpan snapshot immutable ke `calculation_runs` & `calculation_results`. |

---

### 2.10 Keputusan & Pengesahan (`decisions`)
| Method | Path | Permission Wajib | Deskripsi |
|---|---|---|---|
| `GET` | `/calculation-runs/:runId/decisions` | Authenticated | Daftar keputusan resmi pada suatu run dari `approval_decisions`. |
| `POST` | `/calculation-runs/:runId/decisions` | `decision.approve` / `decision.reject` / `all` | Menyimpan pengesahan/penolakan/waitlist secara transaksional, menyertakan `decreeNumber` dan `decisionReason`, serta mengubah status run menjadi `APPROVED`. |

**Request `POST /calculation-runs/:runId/decisions`:**
```json
{
  "decreeNumber": "400.9.1/042/Pem-BA/I/2026",
  "items": [
    {
      "candidateId": "cand-001",
      "decisionStatus": "APPROVED",
      "allocatedProgram": "SEMBAKO",
      "decisionReason": "Peringkat 1 SAW & Desil 1 DTKS — memenuhi kuota Bantuan Pangan Sembako."
    }
  ]
}
```

---

### 2.11 Laporan Resmi, Audit Log & Backup (`reports`, `audit`, `backup`)
| Method | Path | Permission Wajib | Deskripsi |
|---|---|---|---|
| `GET` | `/reports/selection/:runId` | `report.read` / `all` | Data laporan resmi penerima bansos (menggunakan query ke `v_laporan_resmi_penerima_bansos` & metadata periode/SK). |
| `POST` | `/exports` | `report.read` / `all` | Mencatat event ekspor PDF/CSV/Excel ke `audit_logs` dan mengembalikan payload/status ekspor terotorisasi. |
| `GET` | `/audit-events` | `audit.read` / `all` | Daftar `audit_logs` terfilter (`?action=&actorId=&from=&to=&page=&limit=`). **Read-only**, tidak ada `POST`/`PATCH`/`DELETE` publik. |
| `GET` | `/backup-jobs` | `backup.trigger` / `all` | Daftar riwayat `backup_jobs`. |
| `POST` | `/backup-jobs` | `backup.trigger` / `all` | Memicu pencatatan/eksekusi job backup terjadwal/manual dan status uji restore. |
