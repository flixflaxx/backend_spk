import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import { pool } from '../src/config/database.js'

describe('Phase 4: Candidates, Verification, Criteria & Assessments', () => {
  let adminToken
  let operatorToken
  let verifierToken
  let createdCandidateId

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
    if (createdCandidateId) {
      await pool.execute('DELETE FROM assessments WHERE candidate_id = ?', [createdCandidateId])
      await pool.execute('DELETE FROM candidate_applications WHERE id = ?', [createdCandidateId])
    }
    await pool.execute('DELETE FROM criteria WHERE code = ?', ['C99'])
    await pool.end()
  })

  it('GET /api/v1/criteria returns 6 seeded criteria with totalWeight = 1.00', async () => {
    const res = await request(app)
      .get('/api/v1/criteria')
      .set('Authorization', `Bearer ${operatorToken}`)

    expect(res.status).toBe(200)
    expect(res.body.data.length).toBe(6)
    expect(res.body.meta.totalWeight).toBe(1)
  })

  it('POST / PATCH / PUT subcriteria / DELETE criterion enforces criteria.edit permission', async () => {
    const denied = await request(app)
      .post('/api/v1/criteria')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        code: 'C99',
        name: 'Kriteria Test',
        type: 'BENEFIT',
        weight: 0.1,
        unit: 'skor',
      })
    expect(denied.status).toBe(403)

    const created = await request(app)
      .post('/api/v1/criteria')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'C99',
        name: 'Kriteria Test',
        type: 'BENEFIT',
        weight: 0.1,
        unit: 'skor',
        sortOrder: 99,
      })
    expect(created.status).toBe(201)

    const subRes = await request(app)
      .put('/api/v1/criteria/C99/subcriteria')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        rules: [
          { categoryLabel: 'Kategori A', rawScore: '1', priorityImpact: 'Rendah', sortOrder: 1 },
        ],
      })
    expect(subRes.status).toBe(200)
    expect(subRes.body.data.subcriteriaRules.length).toBe(1)

    const delRes = await request(app)
      .delete('/api/v1/criteria/C99')
      .set('Authorization', `Bearer ${adminToken}`)
    expect(delRes.status).toBe(200)
  })

  it('Candidate registration (409 duplicate), verification (notes required on reject), and assessment upsert', async () => {
    // res-007 is not yet registered in period-2026-t1
    const regRes = await request(app)
      .post('/api/v1/candidates')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ residentId: 'res-007', periodId: 'period-2026-t1' })
    expect(regRes.status).toBe(201)
    createdCandidateId = regRes.body.data.id

    // Duplicate registration returns 409
    const dupRes = await request(app)
      .post('/api/v1/candidates')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ residentId: 'res-007', periodId: 'period-2026-t1' })
    expect(dupRes.status).toBe(409)

    // Operator cannot verify (403)
    const opVerify = await request(app)
      .post(`/api/v1/candidates/${createdCandidateId}/verification`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ verificationStatus: 'VERIFIED' })
    expect(opVerify.status).toBe(403)

    // Verifier rejecting without notes fails validation (400)
    const noNotes = await request(app)
      .post(`/api/v1/candidates/${createdCandidateId}/verification`)
      .set('Authorization', `Bearer ${verifierToken}`)
      .send({ verificationStatus: 'REJECTED', verificationNotes: '' })
    expect(noNotes.status).toBe(400)

    // Verifier approves
    const verified = await request(app)
      .post(`/api/v1/candidates/${createdCandidateId}/verification`)
      .set('Authorization', `Bearer ${verifierToken}`)
      .send({ verificationStatus: 'VERIFIED', verificationNotes: 'Berkas lengkap.' })
    expect(verified.status).toBe(200)
    expect(verified.body.data.verificationStatus).toBe('VERIFIED')

    // Cost criterion <= 0 rejected with 422
    const badCost = await request(app)
      .put(`/api/v1/candidates/${createdCandidateId}/assessments`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        items: [{ criterionCode: 'C1', rawValue: '0', status: 'VALID' }],
      })
    expect(badCost.status).toBe(422)

    // Valid assessment upsert
    const okAss = await request(app)
      .put(`/api/v1/candidates/${createdCandidateId}/assessments`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        items: [
          { criterionCode: 'C1', rawValue: '1500000', status: 'VALID' },
          { criterionCode: 'C2', rawValue: '3', status: 'VALID' },
        ],
      })
    expect(okAss.status).toBe(200)
    expect(okAss.body.data.length).toBe(2)

    // Period assessments matrix
    const matrix = await request(app)
      .get('/api/v1/periods/period-2026-t1/assessments')
      .set('Authorization', `Bearer ${operatorToken}`)
    expect(matrix.status).toBe(200)
    expect(matrix.body.data.some((c) => c.candidateId === createdCandidateId)).toBe(true)
  })
})
