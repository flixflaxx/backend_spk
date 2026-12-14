import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './config/env.js'
import {
  requestIdMiddleware,
  notFoundMiddleware,
  errorMiddleware,
} from './middlewares/errorMiddleware.js'
import healthRoutes from './modules/backup/health.routes.js'
import authRoutes from './modules/auth/auth.routes.js'
import usersRoutes from './modules/users/users.routes.js'
import residentsRoutes from './modules/residents/residents.routes.js'
import periodsRoutes from './modules/periods/periods.routes.js'
import candidatesRoutes from './modules/candidates/candidates.routes.js'
import criteriaRoutes from './modules/criteria/criteria.routes.js'
import assessmentsRoutes from './modules/assessments/assessments.routes.js'
import sawRoutes from './modules/saw/saw.routes.js'
import decisionsRoutes from './modules/decisions/decisions.routes.js'
import reportsRoutes from './modules/reports/reports.routes.js'
import auditRoutes from './modules/audit/audit.routes.js'
import backupRoutes from './modules/backup/backup.routes.js'

const app = express()

app.use(requestIdMiddleware)
app.use(helmet())

const allowedOrigins = env.CORS_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean)

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (e.g. curl, supertest) or whitelisted origins
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true)
      }
      return callback(new Error('Origin tidak diizinkan oleh kebijakan CORS.'))
    },
    credentials: true,
  })
)

app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true }))

// API v1 Routes
app.use('/api/v1/health', healthRoutes)
app.use('/api/v1/auth', authRoutes)
app.use('/api/v1/users', usersRoutes)
app.use('/api/v1/residents', residentsRoutes)
app.use('/api/v1/periods', periodsRoutes)
app.use('/api/v1/candidates', candidatesRoutes)
app.use('/api/v1/criteria', criteriaRoutes)
app.use('/api/v1', assessmentsRoutes)
app.use('/api/v1', sawRoutes)
app.use('/api/v1/calculation-runs', decisionsRoutes)
app.use('/api/v1', reportsRoutes)
app.use('/api/v1/audit-events', auditRoutes)
app.use('/api/v1/backup-jobs', backupRoutes)

app.use(notFoundMiddleware)
app.use(errorMiddleware)

export default app
