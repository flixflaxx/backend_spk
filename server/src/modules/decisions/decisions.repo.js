import { pool } from '../../config/database.js'

function mapDecision(d) {
  return {
    id: d.id,
    runId: d.run_id,
    candidateId: d.candidate_id,
    decreeNumber: d.decree_number,
    decisionStatus: d.decision_status,
    allocatedProgram: d.allocated_program,
    decisionReason: d.decision_reason,
    approvedBy: d.approved_by,
    approvedAt: d.approved_at,
    approverName: d.approver_name,
    residentName: d.resident_name,
    nikMasked: d.nik_masked,
  }
}

export async function listDecisionsByRunId(executor, runId) {
  const db = executor || pool
  const [rows] = await db.execute(
    `SELECT ad.id, ad.run_id, ad.candidate_id, ad.decree_number,
            ad.decision_status, ad.allocated_program, ad.decision_reason,
            ad.approved_by, ad.approved_at,
            u.display_name AS approver_name,
            r.name AS resident_name, r.nik_masked
     FROM approval_decisions ad
     INNER JOIN users u ON u.id = ad.approved_by
     INNER JOIN candidate_applications ca ON ca.id = ad.candidate_id
     INNER JOIN residents r ON r.id = ca.resident_id
     WHERE ad.run_id = ?
     ORDER BY ad.approved_at ASC`,
    [runId]
  )
  return rows.map(mapDecision)
}

export async function insertDecision(conn, d) {
  await conn.execute(
    `INSERT INTO approval_decisions (
      id, run_id, candidate_id, decree_number, decision_status,
      allocated_program, decision_reason, approved_by, approved_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
    [
      d.id,
      d.runId,
      d.candidateId,
      d.decreeNumber,
      d.decisionStatus,
      d.allocatedProgram ?? null,
      d.decisionReason,
      d.approvedBy,
    ]
  )
}
