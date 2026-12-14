import { Router } from 'express'
import { authMiddleware } from '../../middlewares/authMiddleware.js'
import { requirePermission } from '../../middlewares/rbacMiddleware.js'
import { validateMiddleware } from '../../middlewares/validateMiddleware.js'
import { listAuditSchema } from './audit.schema.js'
import { listAuditEventsHandler } from './audit.controller.js'

const router = Router()

// Read-only: audit_logs is append-only; no POST/PUT/PATCH/DELETE endpoints exposed.
router.get(
  '/',
  authMiddleware,
  requirePermission('audit.read'),
  validateMiddleware(listAuditSchema),
  listAuditEventsHandler
)

export default router
