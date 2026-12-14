import { AppError } from '../utils/errors.js'

/**
 * Default-deny permission middleware.
 * Allows access only if the authenticated user has 'all' or at least one of `allowedPermissions`.
 * @param {...string} allowedPermissions
 */
export function requirePermission(...allowedPermissions) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan.'))
    }

    const userPerms = req.user.permissions || []
    if (userPerms.includes('all')) {
      return next()
    }

    const hasPerm = allowedPermissions.some((perm) => userPerms.includes(perm))
    if (!hasPerm) {
      return next(
        new AppError(
          403,
          'FORBIDDEN',
          'Anda tidak memiliki hak akses untuk melakukan tindakan ini.'
        )
      )
    }

    return next()
  }
}

/**
 * Default-deny role middleware.
 * @param {...string} allowedRoles
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan.'))
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(403, 'FORBIDDEN', 'Peran Anda tidak diizinkan mengakses resource ini.')
      )
    }

    return next()
  }
}
