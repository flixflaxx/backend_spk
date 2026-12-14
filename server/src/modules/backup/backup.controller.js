import { sendSuccess } from '../../utils/response.js'
import * as backupService from './backup.service.js'

export async function listBackupJobsHandler(req, res, next) {
  try {
    const jobs = await backupService.listBackupJobs()
    return sendSuccess(req, res, 200, jobs, { total: jobs.length })
  } catch (err) {
    return next(err)
  }
}

export async function triggerBackupJobHandler(req, res, next) {
  try {
    const job = await backupService.triggerBackupJob(req.body, req.user)
    return sendSuccess(req, res, 201, job)
  } catch (err) {
    return next(err)
  }
}
