import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { pool } from '../config/database.js'
import { AppError } from '../utils/errors.js'

// In-memory store for revoked token JTIs (for explicit logout invalidation)
const revokedTokens = new Set()

export function revokeToken(jti) {
  if (jti) {
    revokedTokens.add(jti)
  }
}

export function isTokenRevoked(jti) {
  return jti ? revokedTokens.has(jti) : false
}

/**
 * Verifies Bearer JWT token and loads active user & permissions from MySQL.
 */
export async function authMiddleware(req, _res, next) {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Token autentikasi tidak ditemukan.'))
    }

    const token = authHeader.slice(7).trim()
    if (!token) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Token autentikasi kosong.'))
    }

    let payload
    try {
      payload = jwt.verify(token, env.JWT_SECRET)
    } catch {
      return next(new AppError(401, 'INVALID_TOKEN', 'Token tidak valid atau telah kedaluwarsa.'))
    }

    if (isTokenRevoked(payload.jti)) {
      return next(new AppError(401, 'TOKEN_REVOKED', 'Sesi telah berakhir (logout). Silakan login kembali.'))
    }

    const [users] = await pool.execute(
      `SELECT id, email, display_name, role, status
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [payload.sub]
    )

    if (!users || users.length === 0) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Pengguna tidak ditemukan.'))
    }

    const user = users[0]
    if (user.status !== 'ACTIVE') {
      return next(new AppError(401, 'ACCOUNT_INACTIVE', 'Akun pengguna tidak aktif.'))
    }

    const [permRows] = await pool.execute(
      `SELECT permission_key
       FROM user_permissions
       WHERE user_id = ?`,
      [user.id]
    )

    req.user = {
      id: user.id,
      email: user.email,
      displayName: user.display_name,
      role: user.role,
      status: user.status,
      permissions: permRows.map((r) => r.permission_key),
      jti: payload.jti,
    }

    return next()
  } catch (err) {
    return next(err)
  }
}
