/**
 * Standard application error with HTTP status, machine-readable code, and optional details.
 */
export class AppError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} code
   * @param {string} message
   * @param {Array<{field?: string, issue: string}>} [details]
   */
  constructor(statusCode, code, message, details = []) {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.code = code
    this.details = details
  }
}
