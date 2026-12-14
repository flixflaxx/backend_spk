import { AppError } from '../utils/errors.js'

/**
 * Validates req.body, req.query, and/or req.params using Zod schemas.
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
export function validateMiddleware(schemas) {
  return (req, _res, next) => {
    const details = []

    if (schemas.params) {
      const parsed = schemas.params.safeParse(req.params)
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          details.push({ field: `params.${issue.path.join('.')}`, issue: issue.message })
        }
      } else {
        req.params = parsed.data
      }
    }

    if (schemas.query) {
      const parsed = schemas.query.safeParse(req.query)
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          details.push({ field: `query.${issue.path.join('.')}`, issue: issue.message })
        }
      } else {
        req.query = parsed.data
      }
    }

    if (schemas.body) {
      const parsed = schemas.body.safeParse(req.body ?? {})
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          details.push({ field: issue.path.join('.') || 'body', issue: issue.message })
        }
      } else {
        req.body = parsed.data
      }
    }

    if (details.length > 0) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Validasi input gagal.', details))
    }

    return next()
  }
}
