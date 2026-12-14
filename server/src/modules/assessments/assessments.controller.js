import { sendSuccess } from '../../utils/response.js'
import * as assessmentsService from './assessments.service.js'

export async function getPeriodAssessmentsHandler(req, res, next) {
  try {
    const matrix = await assessmentsService.getAssessmentsByPeriod(req.params.periodId)
    return sendSuccess(req, res, 200, matrix, { total: matrix.length })
  } catch (err) {
    return next(err)
  }
}

export async function upsertCandidateAssessmentsHandler(req, res, next) {
  try {
    const updated = await assessmentsService.upsertCandidateAssessments(
      req.params.candidateId,
      req.body.items,
      req.user
    )
    return sendSuccess(req, res, 200, updated)
  } catch (err) {
    return next(err)
  }
}
