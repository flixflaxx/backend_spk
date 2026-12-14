import { withTransaction } from '../../config/database.js'
import { AppError } from '../../utils/errors.js'
import { generateId } from '../../utils/idGenerator.js'
import { logAuditEvent } from '../../utils/auditLogger.js'
import { findResidentById } from '../residents/residents.repo.js'
import { findPeriodById } from '../periods/periods.repo.js'
import * as candidatesRepo from './candidates.repo.js'

export async function listCandidates(query) {
  return candidatesRepo.listCandidates(query)
}

export async function registerCandidate({ residentId, periodId }, actor) {
  const id = generateId('cand')

  try {
    return await withTransaction(async (conn) => {
      const resident = await findResidentById(conn, residentId)
      if (!resident) {
        throw new AppError(404, 'RESIDENT_NOT_FOUND', 'Data warga tidak ditemukan.')
      }

      const period = await findPeriodById(conn, periodId)
      if (!period) {
        throw new AppError(404, 'PERIOD_NOT_FOUND', 'Periode seleksi tidak ditemukan.')
      }
      if (period.status === 'CLOSED') {
        throw new AppError(422, 'PERIOD_CLOSED', 'Tidak dapat mendaftarkan calon pada periode yang sudah ditutup.')
      }

      await candidatesRepo.insertCandidate(conn, { id, residentId, periodId })

      await logAuditEvent(conn, {
        actorId: actor.id,
        actorName: actor.displayName,
        role: actor.role,
        action: 'CANDIDATE_REGISTERED',
        targetType: 'Candidate',
        targetId: id,
        outcome: 'SUCCESS',
        requestSummary: `Mendaftarkan warga ${resident.name} pada periode ${period.name}.`,
      })

      return candidatesRepo.findCandidateById(conn, id)
    })
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw new AppError(
        409,
        'CANDIDATE_ALREADY_REGISTERED',
        'Warga sudah terdaftar sebagai calon pada periode seleksi ini.'
      )
    }
    throw err
  }
}

export async function verifyCandidate(id, payload, actor) {
  return withTransaction(async (conn) => {
    const existing = await candidatesRepo.findCandidateById(conn, id)
    if (!existing) {
      throw new AppError(404, 'CANDIDATE_NOT_FOUND', 'Calon penerima tidak ditemukan.')
    }

    await candidatesRepo.updateCandidateVerification(conn, id, {
      verificationStatus: payload.verificationStatus,
      verificationNotes: payload.verificationNotes,
      verifiedBy: actor.id,
    })

    const actionMap = {
      VERIFIED: 'CANDIDATE_VERIFIED',
      REVISION_REQUIRED: 'CANDIDATE_REVISION_REQUIRED',
      REJECTED: 'CANDIDATE_REJECTED',
    }

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: actionMap[payload.verificationStatus],
      targetType: 'Candidate',
      targetId: id,
      outcome: 'SUCCESS',
      requestSummary: `Verifikasi calon ${existing.resident.name}: ${payload.verificationStatus}.`,
    })

    return candidatesRepo.findCandidateById(conn, id)
  })
}
