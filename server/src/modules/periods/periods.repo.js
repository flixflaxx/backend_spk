import { pool } from '../../config/database.js'

function mapPeriod(p) {
  return {
    id: p.id,
    name: p.name,
    startDate: p.start_date,
    endDate: p.end_date,
    status: p.status,
    quota: p.quota,
    quotaSembako: p.quota_sembako,
    quotaPkh: p.quota_pkh,
    quotaPbijk: p.quota_pbijk,
    criteriaVersionId: p.criteria_version_id,
    createdBy: p.created_by,
    activatedAt: p.activated_at,
    lockedAt: p.locked_at,
  }
}

export async function listPeriods() {
  const [rows] = await pool.execute(
    `SELECT id, name, start_date, end_date, status, quota,
            quota_sembako, quota_pkh, quota_pbijk, criteria_version_id,
            created_by, activated_at, locked_at
     FROM selection_periods
     ORDER BY start_date DESC`
  )
  return rows.map(mapPeriod)
}

export async function findPeriodById(executor, id) {
  const db = executor || pool
  const [rows] = await db.execute(
    `SELECT id, name, start_date, end_date, status, quota,
            quota_sembako, quota_pkh, quota_pbijk, criteria_version_id,
            created_by, activated_at, locked_at
     FROM selection_periods
     WHERE id = ?
     LIMIT 1`,
    [id]
  )
  return rows[0] ? mapPeriod(rows[0]) : null
}

export async function insertPeriod(conn, period) {
  await conn.execute(
    `INSERT INTO selection_periods (
      id, name, start_date, end_date, status, quota,
      quota_sembako, quota_pkh, quota_pbijk, criteria_version_id,
      created_by, activated_at, locked_at
    ) VALUES (?, ?, ?, ?, 'DRAFT', ?, ?, ?, ?, ?, ?, NULL, NULL)`,
    [
      period.id,
      period.name,
      period.startDate,
      period.endDate,
      period.quota,
      period.quotaSembako,
      period.quotaPkh,
      period.quotaPbijk,
      period.criteriaVersionId,
      period.createdBy,
    ]
  )
}

export async function updatePeriodQuota(conn, id, q) {
  await conn.execute(
    `UPDATE selection_periods
     SET quota = ?, quota_sembako = ?, quota_pkh = ?, quota_pbijk = ?
     WHERE id = ?`,
    [q.quota, q.quotaSembako, q.quotaPkh, q.quotaPbijk, id]
  )
}

export async function closeAllActivePeriods(conn) {
  await conn.execute(
    `UPDATE selection_periods
     SET status = 'CLOSED', locked_at = NOW()
     WHERE status = 'ACTIVE'`
  )
}

export async function activatePeriod(conn, id) {
  await conn.execute(
    `UPDATE selection_periods
     SET status = 'ACTIVE', activated_at = NOW(), locked_at = NULL
     WHERE id = ?`,
    [id]
  )
}

export async function closePeriod(conn, id) {
  await conn.execute(
    `UPDATE selection_periods
     SET status = 'CLOSED', locked_at = NOW()
     WHERE id = ?`,
    [id]
  )
}
