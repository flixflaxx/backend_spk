import { AppError } from '../../utils/errors.js'
import { logAuditEvent } from '../../utils/auditLogger.js'
import { findRunById } from '../saw/saw.repo.js'
import { findPeriodById } from '../periods/periods.repo.js'
import * as reportsRepo from './reports.repo.js'

export async function getSelectionReport(runId) {
  const run = await findRunById(null, runId)
  if (!run) {
    throw new AppError(404, 'RUN_NOT_FOUND', 'Riwayat perhitungan SAW tidak ditemukan.')
  }

  const period = await findPeriodById(null, run.periodId)
  if (!period) {
    throw new AppError(404, 'PERIOD_NOT_FOUND', 'Periode seleksi tidak ditemukan.')
  }

  const rows = await reportsRepo.queryOfficialReportByPeriodName(period.name)
  return {
    run,
    period,
    rows,
  }
}

export async function exportSelectionReport({ runId, format }, actor) {
  const report = await getSelectionReport(runId)

  await logAuditEvent(null, {
    actorId: actor.id,
    actorName: actor.displayName,
    role: actor.role,
    action: 'REPORT_EXPORTED',
    targetType: 'CalculationRun',
    targetId: runId,
    outcome: 'SUCCESS',
    requestSummary: `Ekspor laporan resmi (${format}) untuk run ${runId} (${report.rows.length} baris).`,
  })

  return {
    exported: true,
    runId,
    format,
    exportedAt: new Date().toISOString(),
    rowCount: report.rows.length,
    report,
  }
}
