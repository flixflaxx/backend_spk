import { pool } from '../../config/database.js'

function mapCandidate(row) {
  return {
    id: row.id,
    residentId: row.resident_id,
    periodId: row.period_id,
    applicationStatus: row.application_status,
    verificationStatus: row.verification_status,
    verificationNotes: row.verification_notes,
    verifiedBy: row.verified_by,
    verifiedAt: row.verified_at,
    createdAt: row.created_at,
    resident: {
      id: row.resident_id,
      nikMasked: row.nik_masked,
      name: row.resident_name,
      addressRtRw: row.address_rt_rw,
      desil: row.desil,
      desilLabel: row.desil_label,
      documentCount: row.document_count,
    },
  }
}

export async function listCandidates({ periodId, verificationStatus }) {
  const where = []
  const params = []

  if (periodId) {
    where.push('ca.period_id = ?')
    params.push(periodId)
  }
  if (verificationStatus) {
    where.push('ca.verification_status = ?')
    params.push(verificationStatus)
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''

  const [rows] = await pool.execute(
    `SELECT ca.id, ca.resident_id, ca.period_id, ca.application_status,
            ca.verification_status, ca.verification_notes, ca.verified_by,
            ca.verified_at, ca.created_at,
            r.nik_masked, r.name AS resident_name, r.address_rt_rw,
            r.desil, r.desil_label, r.document_count
     FROM candidate_applications ca
     INNER JOIN residents r ON r.id = ca.resident_id
     ${whereClause}
     ORDER BY ca.created_at ASC`,
    params
  )

  return rows.map(mapCandidate)
}

export async function findCandidateById(executor, id) {
  const db = executor || pool
  const [rows] = await db.execute(
    `SELECT ca.id, ca.resident_id, ca.period_id, ca.application_status,
            ca.verification_status, ca.verification_notes, ca.verified_by,
            ca.verified_at, ca.created_at,
            r.nik_masked, r.name AS resident_name, r.address_rt_rw,
            r.desil, r.desil_label, r.document_count
     FROM candidate_applications ca
     INNER JOIN residents r ON r.id = ca.resident_id
     WHERE ca.id = ?
     LIMIT 1`,
    [id]
  )
  return rows[0] ? mapCandidate(rows[0]) : null
}

export async function insertCandidate(conn, candidate) {
  await conn.execute(
    `INSERT INTO candidate_applications (
      id, resident_id, period_id, application_status, verification_status, created_at
    ) VALUES (?, ?, ?, 'APPLIED', 'PENDING', NOW())`,
    [candidate.id, candidate.residentId, candidate.periodId]
  )
}

export async function updateCandidateVerification(conn, id, data) {
  const applicationStatus =
    data.verificationStatus === 'VERIFIED'
      ? 'PROCESSED'
      : data.verificationStatus === 'REJECTED'
        ? 'CANCELLED'
        : 'APPLIED'

  await conn.execute(
    `UPDATE candidate_applications
     SET verification_status = ?,
         verification_notes = ?,
         application_status = ?,
         verified_by = ?,
         verified_at = NOW()
     WHERE id = ?`,
    [
      data.verificationStatus,
      data.verificationNotes || null,
      applicationStatus,
      data.verifiedBy,
      id,
    ]
  )
}
