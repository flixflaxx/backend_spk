/**
 * Sends a standardized success response matching API_SPECH.md.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {number} statusCode
 * @param {unknown} data
 * @param {Record<string, unknown>} [extraMeta]
 */
export function sendSuccess(req, res, statusCode, data, extraMeta = {}) {
  return res.status(statusCode).json({
    data,
    meta: {
      requestId: req.requestId,
      ...extraMeta,
    },
  })
}
