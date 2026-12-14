import { withTransaction } from '../../config/database.js'
import { AppError } from '../../utils/errors.js'
import { generateId } from '../../utils/idGenerator.js'
import { logAuditEvent } from '../../utils/auditLogger.js'
import { findRunById, listResultsByRunId, markRunApproved } from '../saw/saw.repo.js'
import * as decisionsRepo from './decisions.repo.js'

export async function listDecisions(runId) {
  const run = await findRunById(null, runId)
  if (!run) {
    throw new AppError(404, 'RUN_NOT_FOUND', 'Riwayat perhitungan SAW tidak ditemukan.')
  }
  return decisionsRepo.listDecisionsByRunId(null, runId)
}

export async function recordDecisions(runId, payload, actor) {
  return withTransaction(async (conn) => {
    const run = await findRunById(conn, runId)
    if (!run) {
      throw new AppError(404, 'RUN_NOT_FOUND', 'Riwayat perhitungan SAW tidak ditemukan.')
    }

    const results = await listResultsByRunId(conn, runId)
    const validCandidates = new Set(results.map((r) => r.candidateId))

    for (const item of payload.items) {
      if (!validCandidates.has(item.candidateId)) {
        throw new AppError(
          422,
          'CANDIDATE_NOT_IN_RUN',
          `Kandidat ${item.candidateId} tidak termasuk dalam hasil perhitungan run ${runId}.`
        )
      }
    }

    for (const item of payload.items) {
      await decisionsRepo.insertDecision(conn, {
        id: generateId('dec'),
        runId,
        candidateId: item.candidateId,
        decreeNumber: payload.decreeNumber,
        decisionStatus: item.decisionStatus,
        allocatedProgram: item.allocatedProgram,
        decisionReason: item.decisionReason,
        approvedBy: actor.id,
      })
    }

    await markRunApproved(conn, runId)

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'APPROVAL_DECISIONS_RECORDED',
      targetType: 'CalculationRun',
      targetId: runId,
      outcome: 'SUCCESS',
      requestSummary: `Pengesahan ${payload.items.length} keputusan penerima bansos dengan SK ${payload.decreeNumber}.`,
    })

    return decisionsRepo.listDecisionsByRunId(conn, runId)
  })
}
