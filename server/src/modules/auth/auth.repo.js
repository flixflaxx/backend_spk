import { pool } from '../../config/database.js'

export async function findUserByEmail(email) {
  const [rows] = await pool.execute(
    `SELECT id, email, display_name, password_hash, role, status
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [email]
  )
  return rows[0] || null
}

export async function findPermissionsByUserId(userId) {
  const [rows] = await pool.execute(
    `SELECT permission_key
     FROM user_permissions
     WHERE user_id = ?
     ORDER BY id ASC`,
    [userId]
  )
  return rows.map((r) => r.permission_key)
}
