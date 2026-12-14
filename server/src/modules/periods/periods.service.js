import { withTransaction } from '../../config/database.js'
import { AppError } from '../../utils/errors.js'
import { generateId } from '../../utils/idGenerator.js'
import { logAuditEvent } from '../../utils/auditLogger.js'
import * as periodsRepo from './periods.repo.js'

export async function listPeriods() {
  return periodsRepo.listPeriods()
}

export async function createPeriod(payload, actor) {
  const id = generateId('period')
  return withTransaction(async (conn) => {
    await periodsRepo.insertPeriod(conn, {
      id,
      ...payload,
      createdBy: actor.id,
    })

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'PERIOD_CREATED',
      targetType: 'SelectionPeriod',
      targetId: id,
      outcome: 'SUCCESS',
      requestSummary: `Membuat periode seleksi ${payload.name} (kuota ${payload.quota}).`,
    })

    return periodsRepo.findPeriodById(conn, id)
  })
}

export async function updateQuota(id, payload, actor) {
  return withTransaction(async (conn) => {
    const existing = await periodsRepo.findPeriodById(conn, id)
    if (!existing) {
      throw new AppError(404, 'PERIOD_NOT_FOUND', 'Periode seleksi tidak ditemukan.')
    }
    if (existing.status === 'CLOSED') {
      throw new AppError(422, 'PERIOD_CLOSED', 'Kuota tidak dapat diubah pada periode yang sudah ditutup.')
    }

    await periodsRepo.updatePeriodQuota(conn, id, payload)

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'PERIOD_QUOTA_UPDATED',
      targetType: 'SelectionPeriod',
      targetId: id,
      outcome: 'SUCCESS',
      requestSummary: `Memperbarui kuota periode ${existing.name} menjadi ${payload.quota} (Sembako: ${payload.quotaSembako}, PKH: ${payload.quotaPkh}, PBI-JK: ${payload.quotaPbijk}).`,
    })

    return periodsRepo.findPeriodById(conn, id)
  })
}

export async function activatePeriod(id, actor) {
  return withTransaction(async (conn) => {
    const existing = await periodsRepo.findPeriodById(conn, id)
    if (!existing) {
      throw new AppError(404, 'PERIOD_NOT_FOUND', 'Periode seleksi tidak ditemukan.')
    }
    if (existing.status === 'CLOSED') {
      throw new AppError(422, 'PERIOD_CLOSED', 'Periode yang sudah ditutup tidak dapat diaktifkan kembali.')
    }

    await periodsRepo.closeAllActivePeriods(conn)
    await periodsRepo.activatePeriod(conn, id)

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'PERIOD_ACTIVATED',
      targetType: 'SelectionPeriod',
      targetId: id,
      outcome: 'SUCCESS',
      requestSummary: `Aktivasi periode seleksi ${existing.name} dengan kuota ${existing.quota}.`,
    })

    return periodsRepo.findPeriodById(conn, id)
  })
}

export async function closePeriod(id, actor) {
  return withTransaction(async (conn) => {
    const existing = await periodsRepo.findPeriodById(conn, id)
    if (!existing) {
      throw new AppError(404, 'PERIOD_NOT_FOUND', 'Periode seleksi tidak ditemukan.')
    }
    if (existing.status === 'CLOSED') {
      return existing
    }

    await periodsRepo.closePeriod(conn, id)

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'PERIOD_CLOSED',
      targetType: 'SelectionPeriod',
      targetId: id,
      outcome: 'SUCCESS',
      requestSummary: `Menutup dan mengunci periode seleksi ${existing.name}.`,
    })

    return periodsRepo.findPeriodById(conn, id)
  })
}
