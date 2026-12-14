import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import { pool } from '../src/config/database.js'

describe('Phase 3: Residents, Documents & Periods', () => {
  let adminToken
  let operatorToken
  let verifierToken
  let createdResidentId
  let createdPeriodId

  beforeAll(async () => {
    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@bulakamah.desa.id', password: 'password123' })
    adminToken = adminRes.body.data.token

    const opRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'operator@bulakamah.desa.id', password: 'password123' })
    operatorToken = opRes.body.data.token

    const verRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'verifikator@bulakamah.desa.id', password: 'password123' })
    verifierToken = verRes.body.data.token
  })

  afterAll(async () => {
    if (createdResidentId) {
      await pool.execute('DELETE FROM residents WHERE id = ?', [createdResidentId])
    }
    if (createdPeriodId) {
      await pool.execute('DELETE FROM selection_periods WHERE id = ?', [createdPeriodId])
    }
    await pool.end()
  })

  it('GET /api/v1/residents returns masked NIKs and supports filters', async () => {
    const res = await request(app)
      .get('/api/v1/residents?desil=1&limit=5')
      .set('Authorization', `Bearer ${verifierToken}`)

    expect(res.status).toBe(200)
    expect(res.body.data.length).toBeGreaterThan(0)
    for (const r of res.body.data) {
      expect(r.nikMasked).toContain('******')
      expect(r.nik).toBeUndefined()
      expect(r.nikLookupHash).toBeUndefined()
    }
  })

  it('POST / PATCH / DELETE resident + upload/download/delete document updates document_count atomically', async () => {
    const createRes = await request(app)
      .post('/api/v1/residents')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        nik: '3201019999880001',
        name: 'Warga Test Integrasi',
        birthDate: '1980-05-05',
        addressStreet: 'Kampung Bulak Amah RT 01/RW 03',
        addressRtRw: '001/003',
        desil: 2,
        desilLabel: 'Desil 2 (Miskin)',
        dtksStatus: 'TERDAFTAR',
        povertyIndex: 80.5,
        incomePerCapita: 450000,
        socialAidEligibility: 'PRIORITAS_UTAMA',
      })

    expect(createRes.status).toBe(201)
    createdResidentId = createRes.body.data.id
    expect(createRes.body.data.nikMasked).toBe('320101******0001')

    // Search by exact 16-digit NIK using lookup hash
    const searchRes = await request(app)
      .get('/api/v1/residents?search=3201019999880001')
      .set('Authorization', `Bearer ${operatorToken}`)
    expect(searchRes.status).toBe(200)
    expect(searchRes.body.data.some((r) => r.id === createdResidentId)).toBe(true)

    // Upload PDF document
    const uploadRes = await request(app)
      .post(`/api/v1/residents/${createdResidentId}/documents`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .field('docType', 'KK')
      .attach('file', Buffer.from('%PDF-1.4 dummy test pdf content'), {
        filename: 'kk_test.pdf',
        contentType: 'application/pdf',
      })

    expect(uploadRes.status).toBe(201)
    const docId = uploadRes.body.data.id

    // Verify documentCount incremented to 1
    const detailAfterUpload = await request(app)
      .get(`/api/v1/residents/${createdResidentId}`)
      .set('Authorization', `Bearer ${verifierToken}`)
    expect(detailAfterUpload.status).toBe(200)
    expect(detailAfterUpload.body.data.documentCount).toBe(1)

    // Download document as verifier
    const dlRes = await request(app)
      .get(`/api/v1/residents/${createdResidentId}/documents/${docId}/download`)
      .set('Authorization', `Bearer ${verifierToken}`)
    expect(dlRes.status).toBe(200)
    expect(dlRes.headers['content-type']).toContain('application/pdf')

    // Delete document and check documentCount decremented to 0
    const delDocRes = await request(app)
      .delete(`/api/v1/residents/${createdResidentId}/documents/${docId}`)
      .set('Authorization', `Bearer ${operatorToken}`)
    expect(delDocRes.status).toBe(200)

    const detailAfterDel = await request(app)
      .get(`/api/v1/residents/${createdResidentId}`)
      .set('Authorization', `Bearer ${operatorToken}`)
    expect(detailAfterDel.body.data.documentCount).toBe(0)

    // Delete resident
    const delRes = await request(app)
      .delete(`/api/v1/residents/${createdResidentId}`)
      .set('Authorization', `Bearer ${operatorToken}`)
    expect(delRes.status).toBe(200)
    createdResidentId = null
  })

  it('Periods: OPERATOR cannot create period (403), SUPER_ADMIN can create, update quota, and close', async () => {
    const denied = await request(app)
      .post('/api/v1/periods')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        name: 'Periode Test Denied',
        startDate: '2026-06-01',
        endDate: '2026-08-31',
        quota: 5,
      })
    expect(denied.status).toBe(403)

    const createRes = await request(app)
      .post('/api/v1/periods')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Periode Test 2026',
        startDate: '2026-06-01',
        endDate: '2026-08-31',
        quota: 6,
        quotaSembako: 2,
        quotaPkh: 2,
        quotaPbijk: 2,
      })
    expect(createRes.status).toBe(201)
    createdPeriodId = createRes.body.data.id
    expect(createRes.body.data.status).toBe('DRAFT')

    const quotaRes = await request(app)
      .patch(`/api/v1/periods/${createdPeriodId}/quota`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ quota: 9, quotaSembako: 3, quotaPkh: 3, quotaPbijk: 3 })
    expect(quotaRes.status).toBe(200)
    expect(quotaRes.body.data.quota).toBe(9)

    const closeRes = await request(app)
      .post(`/api/v1/periods/${createdPeriodId}/close`)
      .set('Authorization', `Bearer ${adminToken}`)
    expect(closeRes.status).toBe(200)
    expect(closeRes.body.data.status).toBe('CLOSED')
  })
})
