import { Router } from 'express'
import { authMiddleware } from '../../middlewares/authMiddleware.js'
import { requirePermission } from '../../middlewares/rbacMiddleware.js'
import { validateMiddleware } from '../../middlewares/validateMiddleware.js'
import { selectionReportParamSchema, exportReportSchema } from './reports.schema.js'
import { getSelectionReportHandler, exportReportHandler } from './reports.controller.js'

const router = Router()

router.get(
  '/reports/selection/:runId',
  authMiddleware,
  requirePermission('report.read'),
  validateMiddleware(selectionReportParamSchema),
  getSelectionReportHandler
)

router.post(
  '/exports',
  authMiddleware,
  requirePermission('report.read'),
  validateMiddleware(exportReportSchema),
  exportReportHandler
)

export default router
