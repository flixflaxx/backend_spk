import { Router } from 'express'
import { authMiddleware } from '../../middlewares/authMiddleware.js'
import { requirePermission } from '../../middlewares/rbacMiddleware.js'
import { validateMiddleware } from '../../middlewares/validateMiddleware.js'
import {
  listCandidatesSchema,
  registerCandidateSchema,
  verifyCandidateSchema,
} from './candidates.schema.js'
import {
  listCandidatesHandler,
  registerCandidateHandler,
  verifyCandidateHandler,
} from './candidates.controller.js'

const router = Router()

router.use(authMiddleware)

router.get(
  '/',
  requirePermission('candidate.read', 'candidate.manage', 'verification.review'),
  validateMiddleware(listCandidatesSchema),
  listCandidatesHandler
)

router.post(
  '/',
  requirePermission('candidate.manage'),
  validateMiddleware(registerCandidateSchema),
  registerCandidateHandler
)

router.post(
  '/:id/verification',
  requirePermission('verification.review'),
  validateMiddleware(verifyCandidateSchema),
  verifyCandidateHandler
)

export default router
