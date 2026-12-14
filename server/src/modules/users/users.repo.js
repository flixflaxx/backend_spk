import { pool } from '../../config/database.js'

export async function listUsers() {
  const [users] = await pool.execute(
    `SELECT id, email, display_name, role, status, created_at, updated_at
     FROM users
     ORDER BY created_at ASC`
  )
  const [perms] = await pool.execute(
    `SELECT user_id, permission_key
     FROM user_permissions
     ORDER BY id ASC`
  )

  const permMap = new Map()
  for (const row of perms) {
    if (!permMap.has(row.user_id)) {
      permMap.set(row.user_id, [])
    }
    permMap.get(row.user_id).push(row.permission_key)
  }

  return users.map((u) => ({
    id: u.id,
    email: u.email,
    displayName: u.display_name,
    role: u.role,
    status: u.status,
    createdAt: u.created_at,
    updatedAt: u.updated_at,
    permissions: permMap.get(u.id) || [],
  }))
}

export async function findUserById(executor, id) {
  const db = executor || pool
  const [rows] = await db.execute(
    `SELECT id, email, display_name, role, status, created_at, updated_at
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [id]
  )
  if (rows.length === 0) return null

  const [perms] = await db.execute(
    `SELECT permission_key
     FROM user_permissions
     WHERE user_id = ?
     ORDER BY id ASC`,
    [id]
  )

  const u = rows[0]
  return {
    id: u.id,
    email: u.email,
    displayName: u.display_name,
    role: u.role,
    status: u.status,
    createdAt: u.created_at,
    updatedAt: u.updated_at,
    permissions: perms.map((p) => p.permission_key),
  }
}

export async function insertUser(conn, user) {
  await conn.execute(
    `INSERT INTO users (id, email, display_name, password_hash, role, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, NOW())`,
    [user.id, user.email, user.displayName, user.passwordHash, user.role, user.status]
  )
}

export async function replacePermissions(conn, userId, permissions) {
  await conn.execute(`DELETE FROM user_permissions WHERE user_id = ?`, [userId])
  const uniquePerms = [...new Set(permissions)]
  for (const perm of uniquePerms) {
    await conn.execute(
      `INSERT INTO user_permissions (user_id, permission_key) VALUES (?, ?)`,
      [userId, perm]
    )
  }
}

export async function updateUserFields(conn, id, updates) {
  const sets = []
  const params = []

  if (updates.displayName !== undefined) {
    sets.push('display_name = ?')
    params.push(updates.displayName)
  }
  if (updates.role !== undefined) {
    sets.push('role = ?')
    params.push(updates.role)
  }
  if (updates.status !== undefined) {
    sets.push('status = ?')
    params.push(updates.status)
  }
  if (updates.passwordHash !== undefined) {
    sets.push('password_hash = ?')
    params.push(updates.passwordHash)
  }

  if (sets.length === 0) return

  params.push(id)
  await conn.execute(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params)
}

export async function deleteUser(conn, id) {
  await conn.execute(`DELETE FROM users WHERE id = ?`, [id])
}

export async function deactivateUser(conn, id) {
  await conn.execute(`UPDATE users SET status = 'INACTIVE' WHERE id = ?`, [id])
}
