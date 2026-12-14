import { randomUUID } from 'node:crypto'
import { ZodError } from 'zod'
import { env } from '../config/env.js'
import { AppError } from '../utils/errors.js'

/**
 * Attaches a correlation requestId to every incoming request and response header.
 */
export function requestIdMiddleware(req, res, next) {
  const incoming = req.headers['x-request-id']
  const requestId =
    typeof incoming === 'string' && incoming.trim().length > 0
      ? incoming.trim().slice(0, 64)
      : `req_${randomUUID().replace(/-/g, '').slice(0, 16)}`
  req.requestId = requestId
  res.setHeader('X-Request-Id', requestId)
  next()
}

/**
 * 404 Not Found handler for unmatched routes.
 */
export function notFoundMiddleware(req, _res, next) {
  next(new AppError(404, 'ROUTE_NOT_FOUND', `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`))
}

/**
 * Global error handler producing standardized JSON error payloads.
 */
export function errorMiddleware(err, req, res, _next) {
  const requestId = req.requestId || `req_${randomUUID().replace(/-/g, '').slice(0, 16)}`

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        requestId,
        ...(err.details && err.details.length > 0 ? { details: err.details } : {}),
      },
    })
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      issue: issue.message,
    }))
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Input request tidak valid.',
        requestId,
        details,
      },
    })
  }

  // Multer file upload errors
  if (err && err.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran file melebihi batas maksimal yang diizinkan.'
        : `Kesalahan upload file: ${err.message}`
    return res.status(400).json({
      error: {
        code: 'UPLOAD_ERROR',
        message,
        requestId,
      },
    })
  }

  // MySQL duplicate entry fallback
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      error: {
        code: 'DUPLICATE_ENTRY',
        message: 'Data sudah terdaftar dan melanggar aturan keunikan.',
        requestId,
      },
    })
  }

  const statusCode = err?.statusCode && Number.isInteger(err.statusCode) ? err.statusCode : 500
  const message =
    env.NODE_ENV === 'production' && statusCode >= 500
      ? 'Terjadi kesalahan internal pada server.'
      : err?.message || 'Terjadi kesalahan internal pada server.'

  if (statusCode >= 500 && env.NODE_ENV !== 'test') {
    console.error(`[${requestId}] Unhandled error:`, err)
  }

  return res.status(statusCode).json({
    error: {
      code: statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR',
      message,
      requestId,
    },
  })
}
