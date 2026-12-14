import { Router } from 'express'
import { authMiddleware } from '../../middlewares/authMiddleware.js'
import { requirePermission } from '../../middlewares/rbacMiddleware.js'
import { validateMiddleware } from '../../middlewares/validateMiddleware.js'
import { triggerBackupSchema } from './backup.schema.js'
import { listBackupJobsHandler, triggerBackupJobHandler } from './backup.controller.js'

const router = Router()

router.use(authMiddleware)
router.use(requirePermission('backup.trigger'))

router.get('/', listBackupJobsHandler)
router.post('/', validateMiddleware(triggerBackupSchema), triggerBackupJobHandler)

export default router
