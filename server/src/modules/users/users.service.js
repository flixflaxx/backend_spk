import { withTransaction } from '../../config/database.js'
import { AppError } from '../../utils/errors.js'
import { hashPassword } from '../../utils/crypto.js'
import { generateId } from '../../utils/idGenerator.js'
import { logAuditEvent } from '../../utils/auditLogger.js'
import * as usersRepo from './users.repo.js'

export async function listUsers() {
  return usersRepo.listUsers()
}

export async function createUser(payload, actor) {
  const id = generateId('usr')
  const passwordHash = await hashPassword(payload.password)

  try {
    return await withTransaction(async (conn) => {
      await usersRepo.insertUser(conn, {
        id,
        email: payload.email,
        displayName: payload.displayName,
        passwordHash,
        role: payload.role,
        status: payload.status,
      })

      await usersRepo.replacePermissions(conn, id, payload.permissions)

      await logAuditEvent(conn, {
        actorId: actor.id,
        actorName: actor.displayName,
        role: actor.role,
        action: 'USER_CREATED',
        targetType: 'User',
        targetId: id,
        outcome: 'SUCCESS',
        requestSummary: `Membuat pengguna baru ${payload.email} dengan role ${payload.role}.`,
      })

      return usersRepo.findUserById(conn, id)
    })
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'EMAIL_EXISTS', 'Email sudah terdaftar pada sistem.')
    }
    throw err
  }
}

export async function updateUser(id, payload, actor) {
  return withTransaction(async (conn) => {
    const existing = await usersRepo.findUserById(conn, id)
    if (!existing) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.')
    }

    const updates = {}
    if (payload.displayName !== undefined) updates.displayName = payload.displayName
    if (payload.role !== undefined) updates.role = payload.role
    if (payload.status !== undefined) updates.status = payload.status
    if (payload.password !== undefined) {
      updates.passwordHash = await hashPassword(payload.password)
    }

    await usersRepo.updateUserFields(conn, id, updates)

    if (payload.permissions !== undefined) {
      await usersRepo.replacePermissions(conn, id, payload.permissions)
    }

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'USER_UPDATED',
      targetType: 'User',
      targetId: id,
      outcome: 'SUCCESS',
      requestSummary: `Memperbarui pengguna ${existing.email}.`,
    })

    return usersRepo.findUserById(conn, id)
  })
}

export async function deleteUser(id, actor) {
  if (id === actor.id) {
    throw new AppError(400, 'SELF_DELETE_FORBIDDEN', 'Tidak dapat menghapus atau menonaktifkan akun sendiri.')
  }

  return withTransaction(async (conn) => {
    const existing = await usersRepo.findUserById(conn, id)
    if (!existing) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.')
    }

    let actionTaken = 'DELETED'
    try {
      await usersRepo.deleteUser(conn, id)
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        await usersRepo.deactivateUser(conn, id)
        actionTaken = 'DEACTIVATED'
      } else {
        throw err
      }
    }

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: actionTaken === 'DELETED' ? 'USER_DELETED' : 'USER_DEACTIVATED',
      targetType: 'User',
      targetId: id,
      outcome: 'SUCCESS',
      requestSummary: `${actionTaken === 'DELETED' ? 'Menghapus' : 'Menonaktifkan'} akun ${existing.email}.`,
    })

    return { id, action: actionTaken }
  })
}
