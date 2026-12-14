import { sendSuccess } from '../../utils/response.js'
import * as auditRepo from './audit.repo.js'

export async function listAuditEventsHandler(req, res, next) {
  try {
    const { items, total } = await auditRepo.listAuditEvents(req.query)
    return sendSuccess(req, res, 200, items, {
      page: req.query.page,
      limit: req.query.limit,
      total,
    })
  } catch (err) {
    return next(err)
  }
}
