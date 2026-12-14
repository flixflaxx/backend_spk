import { sendSuccess } from '../../utils/response.js'
import * as authService from './auth.service.js'

export async function loginHandler(req, res, next) {
  try {
    const result = await authService.login(req.body)
    return sendSuccess(req, res, 200, result)
  } catch (err) {
    return next(err)
  }
}

export function meHandler(req, res) {
  const { id, email, displayName, role, status, permissions } = req.user
  return sendSuccess(req, res, 200, {
    id,
    email,
    displayName,
    role,
    status,
    permissions,
  })
}

export async function logoutHandler(req, res, next) {
  try {
    const result = await authService.logout(req.user)
    return sendSuccess(req, res, 200, result)
  } catch (err) {
    return next(err)
  }
}
