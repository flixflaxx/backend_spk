import { randomUUID } from 'node:crypto'

/**
 * Generates a prefixed unique identifier.
 * @param {string} prefix
 * @returns {string}
 */
export function generateId(prefix) {
  return `${prefix}-${randomUUID().replace(/-/g, '').slice(0, 12)}`
}
