import { pool } from '../../config/database.js'

export async function listAssessmentsByPeriod(periodId) {
  const [candidates] = await pool.execute(
    `SELECT ca.id AS candidate_id, ca.verification_status,
            r.id AS resident_id, r.nik_masked, r.name AS resident_name, r.desil
     FROM candidate_applications ca
     INNER JOIN residents r ON r.id = ca.resident_id
     WHERE ca.period_id = ?
     ORDER BY ca.created_at ASC`,
    [periodId]
  )

  const [assessmentRows] = await pool.execute(
    `SELECT a.id, a.candidate_id, a.criterion_code, a.raw_value, a.status, a.author_id, a.created_at
     FROM assessments a
     INNER JOIN candidate_applications ca ON ca.id = a.candidate_id
     WHERE ca.period_id = ?
     ORDER BY a.criterion_code ASC`,
    [periodId]
  )

  const assMap = new Map()
  for (const row of assessmentRows) {
    if (!assMap.has(row.candidate_id)) {
      assMap.set(row.candidate_id, [])
    }
    assMap.get(row.candidate_id).push({
      id: row.id,
      candidateId: row.candidate_id,
      criterionCode: row.criterion_code,
      rawValue: row.raw_value,
      status: row.status,
      authorId: row.author_id,
      createdAt: row.created_at,
    })
  }

  return candidates.map((c) => ({
    candidateId: c.candidate_id,
    residentId: c.resident_id,
    nikMasked: c.nik_masked,
    residentName: c.resident_name,
    desil: c.desil,
    verificationStatus: c.verification_status,
    assessments: assMap.get(c.candidate_id) || [],
  }))
}

export async function listAssessmentsByCandidate(executor, candidateId) {
  const db = executor || pool
  const [rows] = await db.execute(
    `SELECT id, candidate_id, criterion_code, raw_value, status, author_id, created_at
     FROM assessments
     WHERE candidate_id = ?
     ORDER BY criterion_code ASC`,
    [candidateId]
  )
  return rows.map((r) => ({
    id: r.id,
    candidateId: r.candidate_id,
    criterionCode: r.criterion_code,
    rawValue: r.raw_value,
    status: r.status,
    authorId: r.author_id,
    createdAt: r.created_at,
  }))
}

export async function upsertAssessment(conn, item) {
  await conn.execute(
    `INSERT INTO assessments (id, candidate_id, criterion_code, raw_value, status, author_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, NOW())
     ON DUPLICATE KEY UPDATE
       raw_value = VALUES(raw_value),
       status = VALUES(status),
       author_id = VALUES(author_id)`,
    [item.id, item.candidateId, item.criterionCode, item.rawValue, item.status, item.authorId]
  )
}
