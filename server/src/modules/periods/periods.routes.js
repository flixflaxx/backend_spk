import { Router } from 'express'
import { authMiddleware } from '../../middlewares/authMiddleware.js'
import { requirePermission } from '../../middlewares/rbacMiddleware.js'
import { validateMiddleware } from '../../middlewares/validateMiddleware.js'
import {
  periodIdParamSchema,
  createPeriodSchema,
  updateQuotaSchema,
} from './periods.schema.js'
import {
  listPeriodsHandler,
  createPeriodHandler,
  updateQuotaHandler,
  activatePeriodHandler,
  closePeriodHandler,
} from './periods.controller.js'

const router = Router()

router.use(authMiddleware)

router.get('/', listPeriodsHandler)
router.post('/', requirePermission('all'), validateMiddleware(createPeriodSchema), createPeriodHandler)
router.patch(
  '/:id/quota',
  requirePermission('all'),
  validateMiddleware(updateQuotaSchema),
  updateQuotaHandler
)
router.post(
  '/:id/activate',
  requirePermission('all'),
  validateMiddleware(periodIdParamSchema),
  activatePeriodHandler
)
router.post(
  '/:id/close',
  requirePermission('all'),
  validateMiddleware(periodIdParamSchema),
  closePeriodHandler
)

export default router
