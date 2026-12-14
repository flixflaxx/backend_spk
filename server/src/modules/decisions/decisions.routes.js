import { Router } from 'express'
import { authMiddleware } from '../../middlewares/authMiddleware.js'
import { requirePermission } from '../../middlewares/rbacMiddleware.js'
import { validateMiddleware } from '../../middlewares/validateMiddleware.js'
import { runDecisionsParamSchema, createDecisionsSchema } from './decisions.schema.js'
import { listDecisionsHandler, createDecisionsHandler } from './decisions.controller.js'

const router = Router()

router.use(authMiddleware)

router.get(
  '/:runId/decisions',
  validateMiddleware(runDecisionsParamSchema),
  listDecisionsHandler
)

router.post(
  '/:runId/decisions',
  requirePermission('decision.approve', 'decision.reject'),
  validateMiddleware(createDecisionsSchema),
  createDecisionsHandler
)

export default router
