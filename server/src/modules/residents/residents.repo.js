import { pool } from '../../config/database.js'

function mapResidentRow(r) {
  return {
    id: r.id,
    nikMasked: r.nik_masked,
    name: r.name,
    birthDate: r.birth_date,
    addressStreet: r.address_street,
    addressRtRw: r.address_rt_rw,
    phone: r.phone,
    documentCount: r.document_count,
    desil: r.desil,
    desilLabel: r.desil_label,
    dtksStatus: r.dtks_status,
    povertyIndex: r.poverty_index,
    incomePerCapita: r.income_per_capita,
    socialAidEligibility: r.social_aid_eligibility,
    createdAt: r.created_at,
  }
}

function mapDocumentRow(d) {
  return {
    id: d.id,
    residentId: d.resident_id,
    docType: d.doc_type,
    fileName: d.file_name,
    fileSizeBytes: d.file_size_bytes,
    mimeType: d.mime_type,
    uploadedAt: d.uploaded_at,
  }
}

export async function listResidents({ search, nikHash, desil, rtRw, page, limit }) {
  const where = []
  const params = []

  if (search) {
    if (nikHash) {
      where.push('(name LIKE ? OR nik_lookup_hash = ?)')
      params.push(`%${search}%`, nikHash)
    } else {
      where.push('name LIKE ?')
      params.push(`%${search}%`)
    }
  }
  if (desil !== undefined) {
    where.push('desil = ?')
    params.push(desil)
  }
  if (rtRw) {
    where.push('address_rt_rw = ?')
    params.push(rtRw)
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''
  const offset = (page - 1) * limit

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM residents ${whereClause}`,
    params
  )
  const total = countRows[0]?.total || 0

  const [rows] = await pool.execute(
    `SELECT id, nik_masked, name, birth_date, address_street, address_rt_rw,
            phone, document_count, desil, desil_label, dtks_status,
            poverty_index, income_per_capita, social_aid_eligibility, created_at
     FROM residents
     ${whereClause}
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  )

  return {
    items: rows.map(mapResidentRow),
    total,
  }
}

export async function findResidentById(executor, id) {
  const db = executor || pool
  const [rows] = await db.execute(
    `SELECT id, nik_masked, name, birth_date, address_street, address_rt_rw,
            phone, document_count, desil, desil_label, dtks_status,
            poverty_index, income_per_capita, social_aid_eligibility, created_at
     FROM residents
     WHERE id = ?
     LIMIT 1`,
    [id]
  )
  return rows[0] ? mapResidentRow(rows[0]) : null
}

export async function listResidentDocuments(executor, residentId) {
  const db = executor || pool
  const [rows] = await db.execute(
    `SELECT id, resident_id, doc_type, file_name, file_size_bytes, mime_type, uploaded_at
     FROM resident_documents
     WHERE resident_id = ?
     ORDER BY uploaded_at DESC`,
    [residentId]
  )
  return rows.map(mapDocumentRow)
}

export async function findDocumentById(executor, residentId, docId) {
  const db = executor || pool
  const [rows] = await db.execute(
    `SELECT id, resident_id, doc_type, file_name, file_size_bytes, mime_type, uploaded_at
     FROM resident_documents
     WHERE id = ? AND resident_id = ?
     LIMIT 1`,
    [docId, residentId]
  )
  return rows[0] ? mapDocumentRow(rows[0]) : null
}

export async function insertResident(conn, resident) {
  await conn.execute(
    `INSERT INTO residents (
      id, nik_masked, nik_lookup_hash, name, birth_date, address_street,
      address_rt_rw, phone, document_count, desil, desil_label, dtks_status,
      poverty_index, income_per_capita, social_aid_eligibility, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, NOW())`,
    [
      resident.id,
      resident.nikMasked,
      resident.nikLookupHash,
      resident.name,
      resident.birthDate,
      resident.addressStreet,
      resident.addressRtRw,
      resident.phone ?? null,
      resident.desil,
      resident.desilLabel,
      resident.dtksStatus,
      resident.povertyIndex,
      resident.incomePerCapita,
      resident.socialAidEligibility,
    ]
  )
}

export async function updateResidentFields(conn, id, updates) {
  const fieldMap = {
    name: 'name',
    birthDate: 'birth_date',
    addressStreet: 'address_street',
    addressRtRw: 'address_rt_rw',
    phone: 'phone',
    desil: 'desil',
    desilLabel: 'desil_label',
    dtksStatus: 'dtks_status',
    povertyIndex: 'poverty_index',
    incomePerCapita: 'income_per_capita',
    socialAidEligibility: 'social_aid_eligibility',
  }

  const sets = []
  const params = []

  for (const [key, col] of Object.entries(fieldMap)) {
    if (updates[key] !== undefined) {
      sets.push(`${col} = ?`)
      params.push(updates[key])
    }
  }

  if (sets.length === 0) return
  params.push(id)
  await conn.execute(`UPDATE residents SET ${sets.join(', ')} WHERE id = ?`, params)
}

export async function hasHistoricalRunOrDecision(conn, residentId) {
  const [rows] = await conn.execute(
    `SELECT 1 AS found
     FROM candidate_applications ca
     LEFT JOIN calculation_results cr ON cr.candidate_id = ca.id
     LEFT JOIN approval_decisions ad ON ad.candidate_id = ca.id
     WHERE ca.resident_id = ?
       AND (cr.id IS NOT NULL OR ad.id IS NOT NULL)
     LIMIT 1`,
    [residentId]
  )
  return rows.length > 0
}

export async function deleteResident(conn, id) {
  await conn.execute(`DELETE FROM residents WHERE id = ?`, [id])
}

export async function insertDocument(conn, doc) {
  await conn.execute(
    `INSERT INTO resident_documents (
      id, resident_id, doc_type, file_name, file_size_bytes, mime_type, uploaded_at
    ) VALUES (?, ?, ?, ?, ?, ?, NOW())`,
    [doc.id, doc.residentId, doc.docType, doc.fileName, doc.fileSizeBytes, doc.mimeType]
  )
  await conn.execute(
    `UPDATE residents SET document_count = document_count + 1 WHERE id = ?`,
    [doc.residentId]
  )
}

export async function deleteDocument(conn, residentId, docId) {
  await conn.execute(`DELETE FROM resident_documents WHERE id = ? AND resident_id = ?`, [
    docId,
    residentId,
  ])
  await conn.execute(
    `UPDATE residents SET document_count = GREATEST(document_count - 1, 0) WHERE id = ?`,
    [residentId]
  )
}
