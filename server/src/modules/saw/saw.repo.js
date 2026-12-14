import { pool } from '../../config/database.js'

function mapRun(r) {
  return {
    id: r.id,
    periodId: r.period_id,
    criteriaVersionId: r.criteria_version_id,
    executedBy: r.executed_by,
    executedAt: r.executed_at,
    includedCount: r.included_count,
    excludedCount: r.excluded_count,
    status: r.status,
  }
}

export async function listRuns(periodId) {
  const where = periodId ? 'WHERE period_id = ?' : ''
  const params = periodId ? [periodId] : []
  const [rows] = await pool.execute(
    `SELECT id, period_id, criteria_version_id, executed_by, executed_at,
            included_count, excluded_count, status
     FROM calculation_runs
     ${where}
     ORDER BY executed_at DESC`,
    params
  )
  return rows.map(mapRun)
}

export async function findRunById(executor, runId) {
  const db = executor || pool
  const [rows] = await db.execute(
    `SELECT id, period_id, criteria_version_id, executed_by, executed_at,
            included_count, excluded_count, status
     FROM calculation_runs
     WHERE id = ?
     LIMIT 1`,
    [runId]
  )
  return rows[0] ? mapRun(rows[0]) : null
}

export async function listResultsByRunId(executor, runId) {
  const db = executor || pool
  const [rows] = await db.execute(
    `SELECT cr.id, cr.run_id, cr.candidate_id, cr.preference_decimal,
            cr.preference_fraction, cr.rank_position, cr.within_quota,
            cr.allocated_program,
            r.nik_masked, r.name AS resident_name, r.desil, r.desil_label
     FROM calculation_results cr
     INNER JOIN candidate_applications ca ON ca.id = cr.candidate_id
     INNER JOIN residents r ON r.id = ca.resident_id
     WHERE cr.run_id = ?
     ORDER BY cr.rank_position ASC`,
    [runId]
  )
  return rows.map((row) => ({
    id: row.id,
    runId: row.run_id,
    candidateId: row.candidate_id,
    preferenceDecimal: Number(row.preference_decimal),
    preferenceFraction: row.preference_fraction,
    rankPosition: row.rank_position,
    withinQuota: Boolean(row.within_quota),
    allocatedProgram: row.allocated_program,
    resident: {
      nikMasked: row.nik_masked,
      name: row.resident_name,
      desil: row.desil,
      desilLabel: row.desil_label,
    },
  }))
}

export async function loadPeriodCandidatesWithAssessments(conn, periodId) {
  const [candRows] = await conn.execute(
    `SELECT ca.id, ca.verification_status, r.desil
     FROM candidate_applications ca
     INNER JOIN residents r ON r.id = ca.resident_id
     WHERE ca.period_id = ?
     ORDER BY ca.created_at ASC`,
    [periodId]
  )

  const [assRows] = await conn.execute(
    `SELECT a.candidate_id, a.criterion_code, a.raw_value, a.status
     FROM assessments a
     INNER JOIN candidate_applications ca ON ca.id = a.candidate_id
     WHERE ca.period_id = ?`,
    [periodId]
  )

  const assMap = new Map()
  for (const row of assRows) {
    if (!assMap.has(row.candidate_id)) {
      assMap.set(row.candidate_id, [])
    }
    assMap.get(row.candidate_id).push({
      criterionCode: row.criterion_code,
      rawValue: row.raw_value,
      status: row.status,
    })
  }

  return candRows.map((c) => ({
    id: c.id,
    verificationStatus: c.verification_status,
    desil: c.desil,
    assessments: assMap.get(c.id) || [],
  }))
}

export async function insertCalculationRun(conn, run) {
  await conn.execute(
    `INSERT INTO calculation_runs (
      id, period_id, criteria_version_id, executed_by, executed_at,
      included_count, excluded_count, status
    ) VALUES (?, ?, ?, ?, NOW(), ?, ?, 'CALCULATED')`,
    [
      run.id,
      run.periodId,
      run.criteriaVersionId,
      run.executedBy,
      run.includedCount,
      run.excludedCount,
    ]
  )
}

export async function insertCalculationResults(conn, runId, results) {
  for (const r of results) {
    await conn.execute(
      `INSERT INTO calculation_results (
        run_id, candidate_id, preference_decimal, preference_fraction,
        rank_position, within_quota, allocated_program
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        runId,
        r.candidateId,
        r.preferenceDecimal,
        r.preferenceFraction,
        r.rankPosition,
        r.withinQuota,
        r.allocatedProgram,
      ]
    )
  }
}

export async function markRunApproved(conn, runId) {
  await conn.execute(
    `UPDATE calculation_runs SET status = 'APPROVED' WHERE id = ?`,
    [runId]
  )
}
