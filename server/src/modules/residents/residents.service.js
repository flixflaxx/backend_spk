import fs from 'node:fs/promises'
import path from 'node:path'
import { withTransaction } from '../../config/database.js'
import { AppError } from '../../utils/errors.js'
import { maskNik, hashNikLookup } from '../../utils/crypto.js'
import { generateId } from '../../utils/idGenerator.js'
import { logAuditEvent } from '../../utils/auditLogger.js'
import { getUploadDir } from '../../middlewares/uploadMiddleware.js'
import * as residentsRepo from './residents.repo.js'

export async function listResidents(query) {
  const isNikSearch = query.search && /^\d{16}$/.test(query.search)
  const nikHash = isNikSearch ? hashNikLookup(query.search) : null

  return residentsRepo.listResidents({
    search: query.search,
    nikHash,
    desil: query.desil,
    rtRw: query.rtRw,
    page: query.page,
    limit: query.limit,
  })
}

export async function getResidentDetail(id) {
  const resident = await residentsRepo.findResidentById(null, id)
  if (!resident) {
    throw new AppError(404, 'RESIDENT_NOT_FOUND', 'Data warga tidak ditemukan.')
  }
  const documents = await residentsRepo.listResidentDocuments(null, id)
  return { ...resident, documents }
}

export async function createResident(payload, actor) {
  const id = generateId('res')
  const nikMasked = maskNik(payload.nik)
  const nikLookupHash = hashNikLookup(payload.nik)

  try {
    return await withTransaction(async (conn) => {
      await residentsRepo.insertResident(conn, {
        id,
        nikMasked,
        nikLookupHash,
        ...payload,
      })

      await logAuditEvent(conn, {
        actorId: actor.id,
        actorName: actor.displayName,
        role: actor.role,
        action: 'RESIDENT_CREATED',
        targetType: 'Resident',
        targetId: id,
        outcome: 'SUCCESS',
        requestSummary: `Menambahkan data warga ${payload.name} (${nikMasked}).`,
      })

      return residentsRepo.findResidentById(conn, id)
    })
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'NIK_ALREADY_EXISTS', 'NIK sudah terdaftar pada sistem.')
    }
    throw err
  }
}

export async function updateResident(id, payload, actor) {
  return withTransaction(async (conn) => {
    const existing = await residentsRepo.findResidentById(conn, id)
    if (!existing) {
      throw new AppError(404, 'RESIDENT_NOT_FOUND', 'Data warga tidak ditemukan.')
    }

    await residentsRepo.updateResidentFields(conn, id, payload)

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'RESIDENT_UPDATED',
      targetType: 'Resident',
      targetId: id,
      outcome: 'SUCCESS',
      requestSummary: `Memperbarui profil/DTKS warga ${existing.name} (${existing.nikMasked}).`,
    })

    return residentsRepo.findResidentById(conn, id)
  })
}

export async function deleteResident(id, actor) {
  return withTransaction(async (conn) => {
    const existing = await residentsRepo.findResidentById(conn, id)
    if (!existing) {
      throw new AppError(404, 'RESIDENT_NOT_FOUND', 'Data warga tidak ditemukan.')
    }

    const hasHistory = await residentsRepo.hasHistoricalRunOrDecision(conn, id)
    if (hasHistory) {
      throw new AppError(
        409,
        'RESIDENT_HAS_HISTORY',
        'Warga tidak dapat dihapus karena sudah terkait dengan riwayat perhitungan SAW atau keputusan resmi.'
      )
    }

    await residentsRepo.deleteResident(conn, id)

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'RESIDENT_DELETED',
      targetType: 'Resident',
      targetId: id,
      outcome: 'SUCCESS',
      requestSummary: `Menghapus data warga ${existing.name} (${existing.nikMasked}).`,
    })

    return { id, deleted: true }
  })
}

export async function listDocuments(residentId) {
  const existing = await residentsRepo.findResidentById(null, residentId)
  if (!existing) {
    throw new AppError(404, 'RESIDENT_NOT_FOUND', 'Data warga tidak ditemukan.')
  }
  return residentsRepo.listResidentDocuments(null, residentId)
}

export async function uploadDocument(residentId, docType, file, actor) {
  if (!file) {
    throw new AppError(400, 'FILE_REQUIRED', 'File berkas wajib diunggah.')
  }

  const docId = generateId('doc')
  const finalPath = path.join(getUploadDir(), docId)

  try {
    await fs.rename(file.path, finalPath)

    return await withTransaction(async (conn) => {
      const resident = await residentsRepo.findResidentById(conn, residentId)
      if (!resident) {
        throw new AppError(404, 'RESIDENT_NOT_FOUND', 'Data warga tidak ditemukan.')
      }

      const safeFileName = path.basename(file.originalname || `${docType}.bin`).slice(0, 255)
      await residentsRepo.insertDocument(conn, {
        id: docId,
        residentId,
        docType,
        fileName: safeFileName,
        fileSizeBytes: file.size,
        mimeType: file.mimetype,
      })

      await logAuditEvent(conn, {
        actorId: actor.id,
        actorName: actor.displayName,
        role: actor.role,
        action: 'RESIDENT_DOCUMENT_UPLOADED',
        targetType: 'ResidentDocument',
        targetId: docId,
        outcome: 'SUCCESS',
        requestSummary: `Upload berkas ${docType} (${safeFileName}) untuk warga ${resident.name}.`,
      })

      return residentsRepo.findDocumentById(conn, residentId, docId)
    })
  } catch (err) {
    await fs.unlink(finalPath).catch(() => {})
    await fs.unlink(file.path).catch(() => {})
    throw err
  }
}

export async function getDocumentForDownload(residentId, docId, actor) {
  const doc = await residentsRepo.findDocumentById(null, residentId, docId)
  if (!doc) {
    throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Berkas persyaratan tidak ditemukan.')
  }

  const filePath = path.join(getUploadDir(), docId)
  try {
    await fs.access(filePath)
  } catch {
    throw new AppError(404, 'DOCUMENT_FILE_MISSING', 'File fisik berkas tidak tersedia di storage.')
  }

  await logAuditEvent(null, {
    actorId: actor.id,
    actorName: actor.displayName,
    role: actor.role,
    action: 'RESIDENT_DOCUMENT_ACCESSED',
    targetType: 'ResidentDocument',
    targetId: docId,
    outcome: 'SUCCESS',
    requestSummary: `Mengunduh/pratinjau berkas ${doc.docType} (${doc.fileName}).`,
  })

  return { doc, filePath }
}

export async function deleteDocument(residentId, docId, actor) {
  const deletedDoc = await withTransaction(async (conn) => {
    const doc = await residentsRepo.findDocumentById(conn, residentId, docId)
    if (!doc) {
      throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Berkas persyaratan tidak ditemukan.')
    }

    await residentsRepo.deleteDocument(conn, residentId, docId)

    await logAuditEvent(conn, {
      actorId: actor.id,
      actorName: actor.displayName,
      role: actor.role,
      action: 'RESIDENT_DOCUMENT_DELETED',
      targetType: 'ResidentDocument',
      targetId: docId,
      outcome: 'SUCCESS',
      requestSummary: `Menghapus berkas ${doc.docType} (${doc.fileName}).`,
    })

    return doc
  })

  const filePath = path.join(getUploadDir(), docId)
  await fs.unlink(filePath).catch(() => {})

  return { id: deletedDoc.id, deleted: true }
}
