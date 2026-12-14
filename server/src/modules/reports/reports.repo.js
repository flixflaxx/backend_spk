import { pool } from '../../config/database.js'

export async function queryOfficialReportByPeriodName(periodName) {
  const [rows] = await pool.execute(
    `SELECT periode_seleksi, peringkat, nik_warga, nama_warga, alamat,
            kategori_desil, nilai_preferensi_saw, fraksi_eksak, status_kuota,
            program_bantuan, status_pengesahan, nomor_sk, disahkan_oleh, tanggal_pengesahan
     FROM v_laporan_resmi_penerima_bansos
     WHERE periode_seleksi = ?
     ORDER BY peringkat ASC`,
    [periodName]
  )
  return rows
}
