import { withTransaction } from '../../config/database.js'
import { AppError } from '../../utils/errors.js'
import { logAuditEvent } from '../../utils/auditLogger.js'
import * as criteriaRepo from './criteria.repo.js'

export async function listCriteria() {
  const items = await criteriaRepo.listCriteriaWithSubcriteria(null)
  const totalWeight = Number(items.reduce((sum, c) => sum + Number(c.weight), 0).toFixed(4))
  return { items, totalWeight }
}

export async function createCriterion(payload, actor) {
  try {
    return await withTransaction(async (conn) => {
      await criteriaRepo.insertCriterion(conn, payload)
      if (payload.subcriteriaRules && payload.subcriteriaRules.length > 0) {
        await criteriaRepo.replaceSubcriteria(conn, payload.code, payload.subcriteriaRules)
      }

      await logAuditEvent(conn, {
        actorId: actor.id,
        actorName: actor.displayName,
        role: actor.role,
        action: 'CRITERION_CREATED',
        targetType: 'Criterion',
        targetId: payload.code,
        outcome: 'SUCCESS',
        requestSummary: `Menambahkan kriteria ${payload.code} (${payload.name}, ${payload.type}, bobot ${payload.weight}).`,
      })

      return criteriaRepo.findCriterionByCode(conn, payload.code)
    })
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'CRITERION_EXISTS', `Kode kriteria ${payload.code} sudah terdaftar.`)
    }
    throw err
  }
}

export async function updateCriterion(code, payload, actor) {
  return withTransaction(async (conn) => {
    const existing = await criteriaRepo.findCriterionByCode(conn, code)
    if (!existing) {
      throw new AppError(404, 'CRITERION_NOT_FOUND', `Kriteria ${code} tidak ditemukan.`)
    }

    await criteriaRepo.updateCriterionFields(conn, code, payload)

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'CRITERION_UPDATED',
      targetType: 'Criterion',
      targetId: code,
      outcome: 'SUCCESS',
      requestSummary: `Memperbarui kriteria ${code}.`,
    })

    return criteriaRepo.findCriterionByCode(conn, code)
  })
}

export async function deleteCriterion(code, actor) {
  return withTransaction(async (conn) => {
    const existing = await criteriaRepo.findCriterionByCode(conn, code)
    if (!existing) {
      throw new AppError(404, 'CRITERION_NOT_FOUND', `Kriteria ${code} tidak ditemukan.`)
    }

    const total = await criteriaRepo.countCriteria(conn)
    if (total <= 1) {
      throw new AppError(
        422,
        'LAST_CRITERION_FORBIDDEN',
        'Tidak dapat menghapus kriteria terakhir. Sistem membutuhkan minimal 1 kriteria aktif.'
      )
    }

    await criteriaRepo.deleteCriterion(conn, code)

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'CRITERION_DELETED',
      targetType: 'Criterion',
      targetId: code,
      outcome: 'SUCCESS',
      requestSummary: `Menghapus kriteria ${code} (${existing.name}).`,
    })

    return { code, deleted: true }
  })
}

export async function replaceSubcriteria(code, rules, actor) {
  return withTransaction(async (conn) => {
    const existing = await criteriaRepo.findCriterionByCode(conn, code)
    if (!existing) {
      throw new AppError(404, 'CRITERION_NOT_FOUND', `Kriteria ${code} tidak ditemukan.`)
    }

    await criteriaRepo.replaceSubcriteria(conn, code, rules)

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'SUBCRITERIA_UPDATED',
      targetType: 'Criterion',
      targetId: code,
      outcome: 'SUCCESS',
      requestSummary: `Memperbarui ${rules.length} aturan subkriteria untuk ${code}.`,
    })

    return criteriaRepo.findCriterionByCode(conn, code)
  })
}
