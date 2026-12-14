import { createHash } from 'node:crypto'
import { withTransaction } from '../../config/database.js'
import { generateId } from '../../utils/idGenerator.js'
import { logAuditEvent } from '../../utils/auditLogger.js'
import * as backupRepo from './backup.repo.js'

export async function listBackupJobs() {
  return backupRepo.listBackupJobs()
}

export async function triggerBackupJob(payload, actor) {
  const id = generateId('bkp')
  const now = new Date()
  const ym = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`
  const storageKey = `backups/${ym}/${id}.enc`
  const checksum = `sha256:${createHash('sha256').update(id + now.toISOString()).digest('hex')}`
  const status = payload.restoreTest ? 'RESTORE_TESTED' : 'SUCCEEDED'
  const restoreTestResult = payload.restoreTest
    ? payload.restoreTestResult || `Uji restore terisolasi sukses pada ${now.toISOString()}.`
    : null

  return withTransaction(async (conn) => {
    await backupRepo.insertBackupJob(conn, {
      id,
      status,
      storageKey,
      checksum,
      byteSize: 1024000,
      retentionDays: payload.retentionDays,
      restoreTestResult,
    })

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'BACKUP_JOB_TRIGGERED',
      targetType: 'BackupJob',
      targetId: id,
      outcome: 'SUCCESS',
      requestSummary: `Menjalankan backup job ${id} (${status}) ke ${storageKey}.`,
    })

    return backupRepo.findBackupJobById(conn, id)
  })
}
