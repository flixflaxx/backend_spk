import { pool } from '../../config/database.js'

function mapBackup(b) {
  return {
    id: b.id,
    requestedAt: b.requested_at,
    startedAt: b.started_at,
    completedAt: b.completed_at,
    status: b.status,
    storageKey: b.storage_key,
    checksum: b.checksum,
    byteSize: b.byte_size,
    retentionDays: b.retention_days,
    restoreTestResult: b.restore_test_result,
  }
}

export async function listBackupJobs() {
  const [rows] = await pool.execute(
    `SELECT id, requested_at, started_at, completed_at, status,
            storage_key, checksum, byte_size, retention_days, restore_test_result
     FROM backup_jobs
     ORDER BY requested_at DESC`
  )
  return rows.map(mapBackup)
}

export async function findBackupJobById(executor, id) {
  const db = executor || pool
  const [rows] = await db.execute(
    `SELECT id, requested_at, started_at, completed_at, status,
            storage_key, checksum, byte_size, retention_days, restore_test_result
     FROM backup_jobs
     WHERE id = ?
     LIMIT 1`,
    [id]
  )
  return rows[0] ? mapBackup(rows[0]) : null
}

export async function insertBackupJob(conn, job) {
  await conn.execute(
    `INSERT INTO backup_jobs (
      id, requested_at, started_at, completed_at, status,
      storage_key, checksum, byte_size, retention_days, restore_test_result
    ) VALUES (?, NOW(), NOW(), NOW(), ?, ?, ?, ?, ?, ?)`,
    [
      job.id,
      job.status,
      job.storageKey,
      job.checksum,
      job.byteSize,
      job.retentionDays,
      job.restoreTestResult,
    ]
  )
}
