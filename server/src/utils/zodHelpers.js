import { z } from 'zod'

/**
 * Converts empty strings or null to undefined before applying the inner Zod schema.
 * Useful for optional query params like `?desil=&search=`.
 * @param {import('zod').ZodTypeAny} schema
 */
export function emptyToUndefined(schema) {
  return z.preprocess((val) => (val === '' || val === null ? undefined : val), schema)
}
