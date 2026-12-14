import { sendSuccess } from '../../utils/response.js'
import * as residentsService from './residents.service.js'

export async function listResidentsHandler(req, res, next) {
  try {
    const { items, total } = await residentsService.listResidents(req.query)
    return sendSuccess(req, res, 200, items, {
      page: req.query.page,
      limit: req.query.limit,
      total,
    })
  } catch (err) {
    return next(err)
  }
}

export async function getResidentHandler(req, res, next) {
  try {
    const detail = await residentsService.getResidentDetail(req.params.id)
    return sendSuccess(req, res, 200, detail)
  } catch (err) {
    return next(err)
  }
}

export async function createResidentHandler(req, res, next) {
  try {
    const created = await residentsService.createResident(req.body, req.user)
    return sendSuccess(req, res, 201, created)
  } catch (err) {
    return next(err)
  }
}

export async function updateResidentHandler(req, res, next) {
  try {
    const updated = await residentsService.updateResident(req.params.id, req.body, req.user)
    return sendSuccess(req, res, 200, updated)
  } catch (err) {
    return next(err)
  }
}

export async function deleteResidentHandler(req, res, next) {
  try {
    const result = await residentsService.deleteResident(req.params.id, req.user)
    return sendSuccess(req, res, 200, result)
  } catch (err) {
    return next(err)
  }
}

export async function listDocumentsHandler(req, res, next) {
  try {
    const docs = await residentsService.listDocuments(req.params.id)
    return sendSuccess(req, res, 200, docs, { total: docs.length })
  } catch (err) {
    return next(err)
  }
}

export async function uploadDocumentHandler(req, res, next) {
  try {
    const doc = await residentsService.uploadDocument(
      req.params.id,
      req.body.docType,
      req.file,
      req.user
    )
    return sendSuccess(req, res, 201, doc)
  } catch (err) {
    return next(err)
  }
}

export async function downloadDocumentHandler(req, res, next) {
  try {
    const { doc, filePath } = await residentsService.getDocumentForDownload(
      req.params.id,
      req.params.docId,
      req.user
    )
    res.setHeader('Content-Type', doc.mimeType)
    res.setHeader('Content-Disposition', `inline; filename="${doc.fileName}"`)
    return res.sendFile(filePath)
  } catch (err) {
    return next(err)
  }
}

export async function deleteDocumentHandler(req, res, next) {
  try {
    const result = await residentsService.deleteDocument(
      req.params.id,
      req.params.docId,
      req.user
    )
    return sendSuccess(req, res, 200, result)
  } catch (err) {
    return next(err)
  }
}
