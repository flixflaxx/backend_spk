import { pool } from '../../config/database.js'

export async function listAuditEvents({ action, actorId, from, to, page, limit }) {
  const where = []
  const params = []

  if (action) {
    where.push('action = ?')
    params.push(action)
  }
  if (actorId) {
    where.push('actor_id = ?')
    params.push(actorId)
  }
  if (from) {
    where.push('occurred_at >= ?')
    params.push(from)
  }
  if (to) {
    where.push('occurred_at <= ?')
    params.push(to)
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''
  const offset = (page - 1) * limit

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM audit_logs ${whereClause}`,
    params
  )
  const total = countRows[0]?.total || 0

  const [rows] = await pool.execute(
    `SELECT id, actor_id, actor_name, role, action, target_type, target_id,
            outcome, occurred_at, request_summary
     FROM audit_logs
     ${whereClause}
     ORDER BY occurred_at DESC
     LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  )

  return {
    items: rows.map((r) => ({
      id: r.id,
      actorId: r.actor_id,
      actorName: r.actor_name,
      role: r.role,
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      outcome: r.outcome,
      occurredAt: r.occurred_at,
      requestSummary: r.request_summary,
    })),
    total,
  }
}
