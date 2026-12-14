import { Router } from 'express'
import { authMiddleware } from '../../middlewares/authMiddleware.js'
import { requirePermission } from '../../middlewares/rbacMiddleware.js'
import { validateMiddleware } from '../../middlewares/validateMiddleware.js'
import { listRunsSchema, runIdParamSchema, executeSawSchema } from './saw.schema.js'
import {
  listRunsHandler,
  getRunDetailHandler,
  executeSawHandler,
} from './saw.controller.js'

const router = Router()

router.get(
  '/calculation-runs',
  authMiddleware,
  validateMiddleware(listRunsSchema),
  listRunsHandler
)

router.get(
  '/calculation-runs/:id',
  authMiddleware,
  validateMiddleware(runIdParamSchema),
  getRunDetailHandler
)

router.post(
  '/periods/:periodId/calculation-runs',
  authMiddleware,
  requirePermission('saw.run'),
  validateMiddleware(executeSawSchema),
  executeSawHandler
)

export default router
