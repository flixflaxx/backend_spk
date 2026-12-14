import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { env } from '../../config/env.js'
import { authMiddleware } from '../../middlewares/authMiddleware.js'
import { validateMiddleware } from '../../middlewares/validateMiddleware.js'
import { loginSchema } from './auth.schema.js'
import { loginHandler, meHandler, logoutHandler } from './auth.controller.js'

const router = Router()

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 100 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Terlalu banyak percobaan login. Silakan coba lagi beberapa saat lagi.',
    },
  },
})

router.post('/login', loginLimiter, validateMiddleware(loginSchema), loginHandler)
router.get('/me', authMiddleware, meHandler)
router.post('/logout', authMiddleware, logoutHandler)

export default router
