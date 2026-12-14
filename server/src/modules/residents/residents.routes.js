import { Router } from 'express'
import { authMiddleware } from '../../middlewares/authMiddleware.js'
import { requirePermission } from '../../middlewares/rbacMiddleware.js'
import { validateMiddleware } from '../../middlewares/validateMiddleware.js'
import { uploadDocumentMiddleware } from '../../middlewares/uploadMiddleware.js'
import {
  listResidentsSchema,
  residentIdParamSchema,
  createResidentSchema,
  updateResidentSchema,
  uploadDocumentSchema,
  documentParamSchema,
} from './residents.schema.js'
import {
  listResidentsHandler,
  getResidentHandler,
  createResidentHandler,
  updateResidentHandler,
  deleteResidentHandler,
  listDocumentsHandler,
  uploadDocumentHandler,
  downloadDocumentHandler,
  deleteDocumentHandler,
} from './residents.controller.js'

const router = Router()

router.use(authMiddleware)

router.get(
  '/',
  requirePermission('resident.read', 'resident.manage'),
  validateMiddleware(listResidentsSchema),
  listResidentsHandler
)
router.get(
  '/:id',
  requirePermission('resident.read', 'resident.manage'),
  validateMiddleware(residentIdParamSchema),
  getResidentHandler
)
router.post(
  '/',
  requirePermission('resident.manage'),
  validateMiddleware(createResidentSchema),
  createResidentHandler
)
router.patch(
  '/:id',
  requirePermission('resident.manage'),
  validateMiddleware(updateResidentSchema),
  updateResidentHandler
)
router.delete(
  '/:id',
  requirePermission('resident.manage'),
  validateMiddleware(residentIdParamSchema),
  deleteResidentHandler
)

router.get(
  '/:id/documents',
  requirePermission('resident.read', 'resident.manage'),
  validateMiddleware(residentIdParamSchema),
  listDocumentsHandler
)
router.post(
  '/:id/documents',
  requirePermission('resident.manage'),
  uploadDocumentMiddleware,
  validateMiddleware(uploadDocumentSchema),
  uploadDocumentHandler
)
router.get(
  '/:id/documents/:docId/download',
  requirePermission('resident.read', 'verification.review'),
  validateMiddleware(documentParamSchema),
  downloadDocumentHandler
)
router.delete(
  '/:id/documents/:docId',
  requirePermission('resident.manage'),
  validateMiddleware(documentParamSchema),
  deleteDocumentHandler
)

export default router
