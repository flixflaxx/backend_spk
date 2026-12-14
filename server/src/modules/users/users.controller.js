import { sendSuccess } from '../../utils/response.js'
import * as usersService from './users.service.js'

export async function listUsersHandler(req, res, next) {
  try {
    const users = await usersService.listUsers()
    return sendSuccess(req, res, 200, users, { total: users.length })
  } catch (err) {
    return next(err)
  }
}

export async function createUserHandler(req, res, next) {
  try {
    const created = await usersService.createUser(req.body, req.user)
    return sendSuccess(req, res, 201, created)
  } catch (err) {
    return next(err)
  }
}

export async function updateUserHandler(req, res, next) {
  try {
    const updated = await usersService.updateUser(req.params.id, req.body, req.user)
    return sendSuccess(req, res, 200, updated)
  } catch (err) {
    return next(err)
  }
}

export async function deleteUserHandler(req, res, next) {
  try {
    const result = await usersService.deleteUser(req.params.id, req.user)
    return sendSuccess(req, res, 200, result)
  } catch (err) {
    return next(err)
  }
}
