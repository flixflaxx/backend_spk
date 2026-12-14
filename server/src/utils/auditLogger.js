import { pool } from '../config/database.js'
import { generateId } from './idGenerator.js'

/**
 * Appends an immutable audit log entry to `audit_logs`.
 * Can accept either the pool or an active transaction connection (`conn`).
 *
 * @param {import('mysql2/promise').Pool | import('mysql2/promise').PoolConnection | null} executor
 * @param {{
 *   actorId: string,
 *   actorName: string,
 *   role: string,
 *   action: string,
 *   targetType: string,
 *   targetId: string,
 *   outcome?: 'SUCCESS' | 'FAILED' | 'DENIED',
 *   requestSummary: string,
 * }} entry
 */
export async function logAuditEvent(executor, entry) {
  const db = executor || pool
  const id = generateId('aud')
  const outcome = entry.outcome || 'SUCCESS'

  const sql = `
    INSERT INTO audit_logs (
      id, actor_id, actor_name, role, action,
      target_type, target_id, outcome, occurred_at, request_summary
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?)
  `

  await db.execute(sql, [
    id,
    entry.actorId,
    entry.actorName,
    entry.role,
    entry.action,
    entry.targetType,
    entry.targetId,
    outcome,
    entry.requestSummary,
  ])

  return id
}
