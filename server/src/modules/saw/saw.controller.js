import { sendSuccess } from '../../utils/response.js'
import * as sawService from './saw.service.js'

export async function listRunsHandler(req, res, next) {
  try {
    const runs = await sawService.listRuns(req.query.periodId)
    return sendSuccess(req, res, 200, runs, { total: runs.length })
  } catch (err) {
    return next(err)
  }
}

export async function getRunDetailHandler(req, res, next) {
  try {
    const detail = await sawService.getRunDetail(req.params.id)
    return sendSuccess(req, res, 200, detail)
  } catch (err) {
    return next(err)
  }
}

export async function executeSawHandler(req, res, next) {
  try {
    const result = await sawService.executeSawForPeriod(req.params.periodId, req.user)
    return sendSuccess(req, res, 201, result)
  } catch (err) {
    return next(err)
  }
}
