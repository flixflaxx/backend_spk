import { describe, it, expect, afterAll } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import { pool } from '../src/config/database.js'

describe('Phase 1: Health Endpoints & Error Handling', () => {
  afterAll(async () => {
    await pool.end()
  })

  it('GET /api/v1/health/live returns 200 ok', async () => {
    const res = await request(app).get('/api/v1/health/live')
    expect(res.status).toBe(200)
    expect(res.body.data.status).toBe('ok')
    expect(res.body.meta.requestId).toBeDefined()
  })

  it('GET /api/v1/health/ready returns 200 ready when MySQL is connected', async () => {
    const res = await request(app).get('/api/v1/health/ready')
    expect(res.status).toBe(200)
    expect(res.body.data.status).toBe('ready')
    expect(res.body.data.database).toBe('connected')
  })

  it('GET /api/v1/unknown-route returns standardized 404 error', async () => {
    const res = await request(app).get('/api/v1/unknown-route')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND')
    expect(res.body.error.requestId).toBeDefined()
  })
})
