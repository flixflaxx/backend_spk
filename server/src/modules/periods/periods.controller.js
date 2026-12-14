import { sendSuccess } from '../../utils/response.js'
import * as periodsService from './periods.service.js'

export async function listPeriodsHandler(req, res, next) {
  try {
    const periods = await periodsService.listPeriods()
    return sendSuccess(req, res, 200, periods, { total: periods.length })
  } catch (err) {
    return next(err)
  }
}

export async function createPeriodHandler(req, res, next) {
  try {
    const created = await periodsService.createPeriod(req.body, req.user)
    return sendSuccess(req, res, 201, created)
  } catch (err) {
    return next(err)
  }
}

export async function updateQuotaHandler(req, res, next) {
  try {
    const updated = await periodsService.updateQuota(req.params.id, req.body, req.user)
    return sendSuccess(req, res, 200, updated)
  } catch (err) {
    return next(err)
  }
}

export async function activatePeriodHandler(req, res, next) {
  try {
    const updated = await periodsService.activatePeriod(req.params.id, req.user)
    return sendSuccess(req, res, 200, updated)
  } catch (err) {
    return next(err)
  }
}

export async function closePeriodHandler(req, res, next) {
  try {
    const updated = await periodsService.closePeriod(req.params.id, req.user)
    return sendSuccess(req, res, 200, updated)
  } catch (err) {
    return next(err)
  }
}
