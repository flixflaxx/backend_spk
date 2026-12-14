import { withTransaction } from '../../config/database.js'
import { AppError } from '../../utils/errors.js'
import { generateId } from '../../utils/idGenerator.js'
import { logAuditEvent } from '../../utils/auditLogger.js'
import { buildCalculationRun } from '../../domain/saw/run.js'
import { findPeriodById } from '../periods/periods.repo.js'
import { listCriteriaWithSubcriteria } from '../criteria/criteria.repo.js'
import * as sawRepo from './saw.repo.js'

export async function listRuns(periodId) {
  return sawRepo.listRuns(periodId)
}

export async function getRunDetail(runId) {
  const run = await sawRepo.findRunById(null, runId)
  if (!run) {
    throw new AppError(404, 'RUN_NOT_FOUND', 'Riwayat perhitungan SAW tidak ditemukan.')
  }
  const results = await sawRepo.listResultsByRunId(null, runId)
  return { ...run, results }
}

export async function executeSawForPeriod(periodId, actor) {
  const runId = generateId('run')

  return withTransaction(async (conn) => {
    const period = await findPeriodById(conn, periodId)
    if (!period) {
      throw new AppError(404, 'PERIOD_NOT_FOUND', 'Periode seleksi tidak ditemukan.')
    }
    if (period.status === 'CLOSED') {
      throw new AppError(
        422,
        'PERIOD_CLOSED',
        'Tidak dapat menjalankan perhitungan SAW pada periode yang sudah ditutup.'
      )
    }

    const criteria = await listCriteriaWithSubcriteria(conn)
    const weightSum = criteria.reduce((sum, c) => sum + Number(c.weight), 0)
    if (Math.abs(weightSum - 1) > 0.0001) {
      throw new AppError(
        422,
        'WEIGHT_SUM_INVALID',
        `Total bobot kriteria wajib 1.00 sebelum eksekusi SAW (saat ini ${weightSum.toFixed(2)}).`
      )
    }

    const candidates = await sawRepo.loadPeriodCandidatesWithAssessments(conn, periodId)
    const computed = buildCalculationRun({ period, criteria, candidates })

    if (computed.includedCount === 0) {
      throw new AppError(
        422,
        'NO_ELIGIBLE_CANDIDATES',
        'Tidak ada kandidat berstatus VERIFIED dengan penilaian VALID lengkap untuk dihitung.'
      )
    }

    await sawRepo.insertCalculationRun(conn, {
      id: runId,
      periodId,
      criteriaVersionId: period.criteriaVersionId,
      executedBy: actor.id,
      includedCount: computed.includedCount,
      excludedCount: computed.excludedCount,
    })

    await sawRepo.insertCalculationResults(conn, runId, computed.results)

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'CALCULATION_RUN_CREATED',
      targetType: 'CalculationRun',
      targetId: runId,
      outcome: 'SUCCESS',
      requestSummary: `Eksekusi kalkulasi SAW atas ${computed.includedCount} alternatif terverifikasi (${computed.excludedCount} dikecualikan).`,
    })

    const run = await sawRepo.findRunById(conn, runId)
    const results = await sawRepo.listResultsByRunId(conn, runId)
    return {
      ...run,
      excluded: computed.excluded,
      results,
    }
  })
}
