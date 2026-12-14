import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import { pool } from '../src/config/database.js'

describe('Phase 5/6: SAW Runs, Decisions, Reports, Audit, Backup & Security', () => {
  let adminToken
  let operatorToken
  let approverToken
  let auditorToken

  let testPeriodId
  let testCand1Id
  let testCand2Id
  let createdRunId
  let createdBackupId

  beforeAll(async () => {
    const login = async (email) => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'password123' })
      return res.body.data.token
    }

    adminToken = await login('admin@bulakamah.desa.id')
    operatorToken = await login('operator@bulakamah.desa.id')
    approverToken = await login('lurah@bulakamah.desa.id')
    auditorToken = await login('auditor@bulakamah.desa.id')
  })

  afterAll(async () => {
    if (createdRunId) {
      await pool.execute('DELETE FROM approval_decisions WHERE run_id = ?', [createdRunId])
      await pool.execute('DELETE FROM calculation_results WHERE run_id = ?', [createdRunId])
      await pool.execute('DELETE FROM calculation_runs WHERE id = ?', [createdRunId])
    }
    if (testCand1Id) {
      await pool.execute('DELETE FROM assessments WHERE candidate_id = ?', [testCand1Id])
      await pool.execute('DELETE FROM candidate_applications WHERE id = ?', [testCand1Id])
    }
    if (testCand2Id) {
      await pool.execute('DELETE FROM assessments WHERE candidate_id = ?', [testCand2Id])
      await pool.execute('DELETE FROM candidate_applications WHERE id = ?', [testCand2Id])
    }
    if (testPeriodId) {
      await pool.execute('DELETE FROM selection_periods WHERE id = ?', [testPeriodId])
    }
    if (createdBackupId) {
      await pool.execute('DELETE FROM backup_jobs WHERE id = ?', [createdBackupId])
    }
    await pool.end()
  })

  it('GET /api/v1/calculation-runs/run-demo-001 returns seeded baseline run with exact fractions', async () => {
    const res = await request(app)
      .get('/api/v1/calculation-runs/run-demo-001')
      .set('Authorization', `Bearer ${auditorToken}`)

    expect(res.status).toBe(200)
    expect(res.body.data.id).toBe('run-demo-001')
    expect(res.body.data.results.length).toBe(4)
    expect(res.body.data.results[0].preferenceFraction).toBe('19/20')
    expect(res.body.data.results[1].preferenceFraction).toBe('193/300')
    expect(res.body.data.results[2].preferenceFraction).toBe('21/40')
    expect(res.body.data.results[3].preferenceFraction).toBe('99/200')
  })

  it('End-to-end SAW run -> Approval Decisions -> Official Report -> Export Audit', async () => {
    // 1. Create a DRAFT test period (quota 1)
    const periodRes = await request(app)
      .post('/api/v1/periods')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Periode Uji SAW E2E',
        startDate: '2026-07-01',
        endDate: '2026-07-31',
        quota: 1,
        quotaSembako: 1,
        quotaPkh: 0,
        quotaPbijk: 0,
      })
    expect(periodRes.status).toBe(201)
    testPeriodId = periodRes.body.data.id

    // 2. Register 2 candidates (res-001 and res-002)
    const c1 = await request(app)
      .post('/api/v1/candidates')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ residentId: 'res-001', periodId: testPeriodId })
    testCand1Id = c1.body.data.id

    const c2 = await request(app)
      .post('/api/v1/candidates')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ residentId: 'res-002', periodId: testPeriodId })
    testCand2Id = c2.body.data.id

    // 3. Verify only cand1 (cand2 stays PENDING -> must be excluded by eligibility gate)
    const verRes = await request(app)
      .post(`/api/v1/candidates/${testCand1Id}/verification`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'VERIFIED', verificationNotes: 'Lengkap' })
    expect(verRes.status).toBe(200)

    // 4. Fill all 6 VALID assessments for cand1
    const assRes = await request(app)
      .put(`/api/v1/candidates/${testCand1Id}/assessments`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        items: [
          { criterionCode: 'C1', rawValue: '1000000', status: 'VALID' },
          { criterionCode: 'C2', rawValue: '4', status: 'VALID' },
          { criterionCode: 'C3', rawValue: '5', status: 'VALID' },
          { criterionCode: 'C4', rawValue: '2', status: 'VALID' },
          { criterionCode: 'C5', rawValue: '1', status: 'VALID' },
          { criterionCode: 'C6', rawValue: '1', status: 'VALID' },
        ],
      })
    expect(assRes.status).toBe(200)

    // 5. Execute SAW run as OPERATOR
    const sawRes = await request(app)
      .post(`/api/v1/periods/${testPeriodId}/calculation-runs`)
      .set('Authorization', `Bearer ${operatorToken}`)
    expect(sawRes.status).toBe(201)
    createdRunId = sawRes.body.data.id
    expect(sawRes.body.data.includedCount).toBe(1)
    expect(sawRes.body.data.excludedCount).toBe(1)
    expect(sawRes.body.data.results[0].preferenceFraction).toBe('1/1')
    expect(sawRes.body.data.results[0].allocatedProgram).toBe('SEMBAKO')

    // 6. OPERATOR cannot approve decisions (403)
    const opDecide = await request(app)
      .post(`/api/v1/calculation-runs/${createdRunId}/decisions`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        decreeNumber: 'SK-TEST-001',
        items: [
          {
            candidateId: testCand1Id,
            decisionStatus: 'APPROVED',
            allocatedProgram: 'SEMBAKO',
            decisionReason: 'Memenuhi syarat',
          },
        ],
      })
    expect(opDecide.status).toBe(403)

    // 7. APPROVER records official decision (201)
    const appDecide = await request(app)
      .post(`/api/v1/calculation-runs/${createdRunId}/decisions`)
      .set('Authorization', `Bearer ${approverToken}`)
      .send({
        decreeNumber: 'SK-TEST-001',
        items: [
          {
            candidateId: testCand1Id,
            decisionStatus: 'APPROVED',
            allocatedProgram: 'SEMBAKO',
            decisionReason: 'Peringkat 1 SAW & Desil 1 DTKS.',
          },
        ],
      })
    expect(appDecide.status).toBe(201)
    expect(appDecide.body.data[0].decisionStatus).toBe('APPROVED')

    // 8. Official report from v_laporan_resmi_penerima_bansos
    const repRes = await request(app)
      .get(`/api/v1/reports/selection/${createdRunId}`)
      .set('Authorization', `Bearer ${auditorToken}`)
    expect(repRes.status).toBe(200)
    expect(repRes.body.data.rows.length).toBe(1)
    expect(repRes.body.data.rows[0].nomor_sk).toBe('SK-TEST-001')

    // 9. Export audit log event
    const expRes = await request(app)
      .post('/api/v1/exports')
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ runId: createdRunId, format: 'PDF' })
    expect(expRes.status).toBe(201)
    expect(expRes.body.data.exported).toBe(true)
  })

  it('Audit log is read-only for AUDITOR (403 for OPERATOR, 404 for mutating methods)', async () => {
    const denied = await request(app)
      .get('/api/v1/audit-events')
      .set('Authorization', `Bearer ${operatorToken}`)
    expect(denied.status).toBe(403)

    const allowed = await request(app)
      .get('/api/v1/audit-events?limit=5')
      .set('Authorization', `Bearer ${auditorToken}`)
    expect(allowed.status).toBe(200)
    expect(allowed.body.data.length).toBeGreaterThan(0)

    const mutateDel = await request(app)
      .delete('/api/v1/audit-events/aud-001')
      .set('Authorization', `Bearer ${adminToken}`)
    expect(mutateDel.status).toBe(404)
  })

  it('Backup jobs: OPERATOR denied (403), SUPER_ADMIN can list & trigger', async () => {
    const denied = await request(app)
      .get('/api/v1/backup-jobs')
      .set('Authorization', `Bearer ${operatorToken}`)
    expect(denied.status).toBe(403)

    const trigger = await request(app)
      .post('/api/v1/backup-jobs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ retentionDays: 30, restoreTest: true })
    expect(trigger.status).toBe(201)
    createdBackupId = trigger.body.data.id
    expect(trigger.body.data.status).toBe('RESTORE_TESTED')
  })

  it('SQL Injection payload in search query is safely parameterized', async () => {
    const sqli = await request(app)
      .get("/api/v1/residents?search=' OR '1'='1")
      .set('Authorization', `Bearer ${operatorToken}`)
    expect(sqli.status).toBe(200)
    expect(sqli.body.data.length).toBe(0)
  })
})
