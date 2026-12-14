import { Router } from 'express'
import { authMiddleware } from '../../middlewares/authMiddleware.js'
import { requirePermission } from '../../middlewares/rbacMiddleware.js'
import { validateMiddleware } from '../../middlewares/validateMiddleware.js'
import {
  createUserSchema,
  updateUserSchema,
  userIdParamSchema,
} from './users.schema.js'
import {
  listUsersHandler,
  createUserHandler,
  updateUserHandler,
  deleteUserHandler,
} from './users.controller.js'

const router = Router()

router.use(authMiddleware)
router.use(requirePermission('user.manage'))

router.get('/', listUsersHandler)
router.post('/', validateMiddleware(createUserSchema), createUserHandler)
router.patch('/:id', validateMiddleware(updateUserSchema), updateUserHandler)
router.delete('/:id', validateMiddleware(userIdParamSchema), deleteUserHandler)

export default router
