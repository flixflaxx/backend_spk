import { randomUUID } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { env } from '../../config/env.js'
import { AppError } from '../../utils/errors.js'
import { verifyPassword } from '../../utils/crypto.js'
import { logAuditEvent } from '../../utils/auditLogger.js'
import { revokeToken } from '../../middlewares/authMiddleware.js'
import * as authRepo from './auth.repo.js'

export async function login({ email, password }) {
  const user = await authRepo.findUserByEmail(email)
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau password salah.')
  }

  if (user.status !== 'ACTIVE') {
    await logAuditEvent(null, {
      actorId: user.id,
      actorName: user.display_name,
      role: user.role,
      action: 'AUTH_LOGIN',
      targetType: 'User',
      targetId: user.id,
      outcome: 'DENIED',
      requestSummary: `Percobaan login ditolak karena akun ${user.email} tidak aktif.`,
    })
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'Akun pengguna tidak aktif.')
  }

  const valid = await verifyPassword(password, user.password_hash)
  if (!valid) {
    await logAuditEvent(null, {
      actorId: user.id,
      actorName: user.display_name,
      role: user.role,
      action: 'AUTH_LOGIN',
      targetType: 'User',
      targetId: user.id,
      outcome: 'FAILED',
      requestSummary: `Percobaan login gagal (password salah) untuk ${user.email}.`,
    })
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau password salah.')
  }

  const permissions = await authRepo.findPermissionsByUserId(user.id)
  const jti = randomUUID()
  const token = jwt.sign(
    {
      sub: user.id,
      role: user.role,
      jti,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  )

  await logAuditEvent(null, {
    actorId: user.id,
    actorName: user.display_name,
    role: user.role,
    action: 'AUTH_LOGIN',
    targetType: 'User',
    targetId: user.id,
    outcome: 'SUCCESS',
    requestSummary: `Login berhasil untuk ${user.email} (${user.role}).`,
  })

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.display_name,
      role: user.role,
      status: user.status,
      permissions,
    },
  }
}

export async function logout(user) {
  revokeToken(user.jti)

  await logAuditEvent(null, {
    actorId: user.id,
    actorName: user.displayName,
    role: user.role,
    action: 'AUTH_LOGOUT',
    targetType: 'User',
    targetId: user.id,
    outcome: 'SUCCESS',
    requestSummary: `Logout berhasil untuk ${user.email}.`,
  })

  return { loggedOut: true }
}
