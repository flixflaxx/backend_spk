import { sendSuccess } from '../../utils/response.js'
import * as candidatesService from './candidates.service.js'

export async function listCandidatesHandler(req, res, next) {
  try {
    const items = await candidatesService.listCandidates(req.query)
    return sendSuccess(req, res, 200, items, { total: items.length })
  } catch (err) {
    return next(err)
  }
}

export async function registerCandidateHandler(req, res, next) {
  try {
    const created = await candidatesService.registerCandidate(req.body, req.user)
    return sendSuccess(req, res, 201, created)
  } catch (err) {
    return next(err)
  }
}

export async function verifyCandidateHandler(req, res, next) {
  try {
    const updated = await candidatesService.verifyCandidate(req.params.id, req.body, req.user)
    return sendSuccess(req, res, 200, updated)
  } catch (err) {
    return next(err)
  }
}
