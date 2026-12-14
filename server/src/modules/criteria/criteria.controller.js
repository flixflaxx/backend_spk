import { sendSuccess } from '../../utils/response.js'
import * as criteriaService from './criteria.service.js'

export async function listCriteriaHandler(req, res, next) {
  try {
    const { items, totalWeight } = await criteriaService.listCriteria()
    return sendSuccess(req, res, 200, items, { total: items.length, totalWeight })
  } catch (err) {
    return next(err)
  }
}

export async function createCriterionHandler(req, res, next) {
  try {
    const created = await criteriaService.createCriterion(req.body, req.user)
    return sendSuccess(req, res, 201, created)
  } catch (err) {
    return next(err)
  }
}

export async function updateCriterionHandler(req, res, next) {
  try {
    const updated = await criteriaService.updateCriterion(req.params.code, req.body, req.user)
    return sendSuccess(req, res, 200, updated)
  } catch (err) {
    return next(err)
  }
}

export async function deleteCriterionHandler(req, res, next) {
  try {
    const result = await criteriaService.deleteCriterion(req.params.code, req.user)
    return sendSuccess(req, res, 200, result)
  } catch (err) {
    return next(err)
  }
}

export async function replaceSubcriteriaHandler(req, res, next) {
  try {
    const updated = await criteriaService.replaceSubcriteria(
      req.params.code,
      req.body.rules,
      req.user
    )
    return sendSuccess(req, res, 200, updated)
  } catch (err) {
    return next(err)
  }
}
