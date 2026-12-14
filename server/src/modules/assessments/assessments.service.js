import { withTransaction } from '../../config/database.js'
import { AppError } from '../../utils/errors.js'
import { generateId } from '../../utils/idGenerator.js'
import { logAuditEvent } from '../../utils/auditLogger.js'
import { findPeriodById } from '../periods/periods.repo.js'
import { findCandidateById } from '../candidates/candidates.repo.js'
import { listCriteriaWithSubcriteria } from '../criteria/criteria.repo.js'
import * as assessmentsRepo from './assessments.repo.js'

export async function getAssessmentsByPeriod(periodId) {
  const period = await findPeriodById(null, periodId)
  if (!period) {
    throw new AppError(404, 'PERIOD_NOT_FOUND', 'Periode seleksi tidak ditemukan.')
  }
  return assessmentsRepo.listAssessmentsByPeriod(periodId)
}

export async function upsertCandidateAssessments(candidateId, items, actor) {
  return withTransaction(async (conn) => {
    const candidate = await findCandidateById(conn, candidateId)
    if (!candidate) {
      throw new AppError(404, 'CANDIDATE_NOT_FOUND', 'Calon penerima tidak ditemukan.')
    }

    const criteriaList = await listCriteriaWithSubcriteria(conn)
    const criteriaMap = new Map(criteriaList.map((c) => [c.code, c]))

    const validationDetails = []

    for (const item of items) {
      const criterion = criteriaMap.get(item.criterionCode)
      if (!criterion) {
        validationDetails.push({
          field: item.criterionCode,
          issue: `Kode kriteria ${item.criterionCode} tidak terdaftar.`,
        })
        continue
      }

      if (item.status === 'VALID') {
        if (item.rawValue === '') {
          validationDetails.push({
            field: item.criterionCode,
            issue: 'Nilai kriteria wajib diisi untuk status VALID.',
          })
          continue
        }

        const num = Number(item.rawValue)
        if (!Number.isFinite(num)) {
          validationDetails.push({
            field: item.criterionCode,
            issue: 'Nilai kriteria harus berupa angka valid.',
          })
          continue
        }

        if (criterion.type === 'COST' && num <= 0) {
          validationDetails.push({
            field: item.criterionCode,
            issue: 'Kriteria COST wajib bernilai lebih besar dari 0.',
          })
          continue
        }

        if (criterion.scaleMin !== null && num < criterion.scaleMin) {
          validationDetails.push({
            field: item.criterionCode,
            issue: `Nilai minimal untuk ${item.criterionCode} adalah ${criterion.scaleMin}.`,
          })
          continue
        }

        if (criterion.scaleMax !== null && num > criterion.scaleMax) {
          validationDetails.push({
            field: item.criterionCode,
            issue: `Nilai maksimal untuk ${item.criterionCode} adalah ${criterion.scaleMax}.`,
          })
          continue
        }
      }
    }

    if (validationDetails.length > 0) {
      throw new AppError(
        422,
        'ASSESSMENT_VALIDATION_FAILED',
        'Validasi nilai penilaian kriteria gagal.',
        validationDetails
      )
    }

    for (const item of items) {
      await assessmentsRepo.upsertAssessment(conn, {
        id: generateId('ass'),
        candidateId,
        criterionCode: item.criterionCode,
        rawValue: item.rawValue,
        status: item.status,
        authorId: actor.id,
      })
    }

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'ASSESSMENTS_UPSERTED',
      targetType: 'Candidate',
      targetId: candidateId,
      outcome: 'SUCCESS',
      requestSummary: `Menyimpan/memperbarui ${items.length} nilai penilaian untuk calon ${candidate.resident.name}.`,
    })

    return assessmentsRepo.listAssessmentsByCandidate(conn, candidateId)
  })
}
