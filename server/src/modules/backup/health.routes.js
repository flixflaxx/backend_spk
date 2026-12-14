import { Router } from 'express'
import { checkDatabaseHealth } from '../../config/database.js'
import { sendSuccess } from '../../utils/response.js'
import { AppError } from '../../utils/errors.js'

const router = Router()

/**
 * GET /api/v1/health/live
 * Public liveness probe.
 */
router.get('/live', (req, res) => {
  return sendSuccess(req, res, 200, { status: 'ok', service: 'spk-bansos-bulak-amah' })
})

/**
 * GET /api/v1/health/ready
 * Readiness probe checking MySQL pool connectivity with SELECT 1.
 */
router.get('/ready', async (req, res, next) => {
  try {
    const dbReady = await checkDatabaseHealth()
    if (!dbReady) {
      return next(new AppError(503, 'DB_NOT_READY', 'Koneksi database MySQL belum siap.'))
    }
    return sendSuccess(req, res, 200, { status: 'ready', database: 'connected' })
  } catch (err) {
    return next(new AppError(503, 'DB_NOT_READY', `Database tidak dapat dijangkau: ${err.message}`))
  }
})

export default router
