import { sendSuccess } from '../../utils/response.js'
import * as decisionsService from './decisions.service.js'

export async function listDecisionsHandler(req, res, next) {
  try {
    const items = await decisionsService.listDecisions(req.params.runId)
    return sendSuccess(req, res, 200, items, { total: items.length })
  } catch (err) {
    return next(err)
  }
}

export async function createDecisionsHandler(req, res, next) {
  try {
    const created = await decisionsService.recordDecisions(
      req.params.runId,
      req.body,
      req.user
    )
    return sendSuccess(req, res, 201, created, { total: created.length })
  } catch (err) {
    return next(err)
  }
}
