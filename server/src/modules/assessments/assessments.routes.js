import { Router } from 'express'
import { authMiddleware } from '../../middlewares/authMiddleware.js'
import { requirePermission } from '../../middlewares/rbacMiddleware.js'
import { validateMiddleware } from '../../middlewares/validateMiddleware.js'
import {
  periodAssessmentsParamSchema,
  upsertAssessmentsSchema,
} from './assessments.schema.js'
import {
  getPeriodAssessmentsHandler,
  upsertCandidateAssessmentsHandler,
} from './assessments.controller.js'

const router = Router()

router.get(
  '/periods/:periodId/assessments',
  authMiddleware,
  requirePermission('assessment.input', 'saw.run', 'report.read'),
  validateMiddleware(periodAssessmentsParamSchema),
  getPeriodAssessmentsHandler
)

router.put(
  '/candidates/:candidateId/assessments',
  authMiddleware,
  requirePermission('assessment.input'),
  validateMiddleware(upsertAssessmentsSchema),
  upsertCandidateAssessmentsHandler
)

export default router
