import { Router } from 'express'
import { authMiddleware } from '../../middlewares/authMiddleware.js'
import { requirePermission } from '../../middlewares/rbacMiddleware.js'
import { validateMiddleware } from '../../middlewares/validateMiddleware.js'
import {
  criterionCodeParamSchema,
  createCriterionSchema,
  updateCriterionSchema,
  replaceSubcriteriaSchema,
} from './criteria.schema.js'
import {
  listCriteriaHandler,
  createCriterionHandler,
  updateCriterionHandler,
  deleteCriterionHandler,
  replaceSubcriteriaHandler,
} from './criteria.controller.js'

const router = Router()

router.use(authMiddleware)

router.get('/', listCriteriaHandler)
router.post('/', requirePermission('criteria.edit'), validateMiddleware(createCriterionSchema), createCriterionHandler)
router.patch(
  '/:code',
  requirePermission('criteria.edit'),
  validateMiddleware(updateCriterionSchema),
  updateCriterionHandler
)
router.delete(
  '/:code',
  requirePermission('criteria.edit'),
  validateMiddleware(criterionCodeParamSchema),
  deleteCriterionHandler
)
router.put(
  '/:code/subcriteria',
  requirePermission('criteria.edit'),
  validateMiddleware(replaceSubcriteriaSchema),
  replaceSubcriteriaHandler
)

export default router
