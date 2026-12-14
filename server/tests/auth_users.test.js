import { describe, it, expect, afterAll } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import { pool } from '../src/config/database.js'

describe('Phase 2: Auth, RBAC & Users', () => {
  let adminToken
  let operatorToken
  let createdUserId

  afterAll(async () => {
    if (createdUserId) {
      await pool.execute('DELETE FROM audit_logs WHERE target_id = ?', [createdUserId])
      await pool.execute('DELETE FROM users WHERE id = ?', [createdUserId])
    }
    await pool.end()
  })

  it('POST /api/v1/auth/login succeeds for SUPER_ADMIN and returns no password_hash', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@bulakamah.desa.id', password: 'password123' })

    expect(res.status).toBe(200)
    expect(res.body.data.token).toBeTruthy()
    expect(res.body.data.user.role).toBe('SUPER_ADMIN')
    expect(res.body.data.user.password_hash).toBeUndefined()
    expect(res.body.data.user.passwordHash).toBeUndefined()
    adminToken = res.body.data.token
  })

  it('POST /api/v1/auth/login succeeds for OPERATOR', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'operator@bulakamah.desa.id', password: 'password123' })

    expect(res.status).toBe(200)
    operatorToken = res.body.data.token
  })

  it('GET /api/v1/auth/me returns 401 without token and 200 with valid token', async () => {
    const unauth = await request(app).get('/api/v1/auth/me')
    expect(unauth.status).toBe(401)

    const auth = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminToken}`)
    expect(auth.status).toBe(200)
    expect(auth.body.data.email).toBe('admin@bulakamah.desa.id')
  })

  it('GET /api/v1/users denies OPERATOR (403) and allows SUPER_ADMIN (200)', async () => {
    const denied = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${operatorToken}`)
    expect(denied.status).toBe(403)

    const allowed = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
    expect(allowed.status).toBe(200)
    expect(Array.isArray(allowed.body.data)).toBe(true)
    for (const u of allowed.body.data) {
      expect(u.password_hash).toBeUndefined()
    }
  })

  it('POST / PATCH / DELETE /api/v1/users works atomically', async () => {
    const createRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'test.petugas@bulakamah.desa.id',
        displayName: 'Petugas Test',
        password: 'password123',
        role: 'VERIFIER',
        permissions: ['verification.review', 'resident.read'],
      })

    expect(createRes.status).toBe(201)
    createdUserId = createRes.body.data.id
    expect(createRes.body.data.permissions).toEqual(['verification.review', 'resident.read'])

    const patchRes = await request(app)
      .patch(`/api/v1/users/${createdUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        displayName: 'Petugas Test Updated',
        permissions: ['verification.review'],
      })

    expect(patchRes.status).toBe(200)
    expect(patchRes.body.data.displayName).toBe('Petugas Test Updated')
    expect(patchRes.body.data.permissions).toEqual(['verification.review'])

    const delRes = await request(app)
      .delete(`/api/v1/users/${createdUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)

    expect(delRes.status).toBe(200)
    expect(delRes.body.data.action).toBe('DELETED')
    createdUserId = null
  })

  it('POST /api/v1/auth/logout revokes token so subsequent /auth/me fails with 401', async () => {
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${operatorToken}`)
    expect(logoutRes.status).toBe(200)

    const meAfter = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${operatorToken}`)
    expect(meAfter.status).toBe(401)
  })
})
