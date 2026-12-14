import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import multer from 'multer'
import { env } from '../config/env.js'
import { AppError } from '../utils/errors.js'

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'application/pdf'])

export function getUploadDir() {
  const dir = path.resolve(env.UPLOAD_DIR)
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    cb(null, getUploadDir())
  },
  filename(_req, _file, cb) {
    cb(null, `tmp-${randomUUID()}`)
  },
})

function fileFilter(_req, file, cb) {
  if (!ALLOWED_MIMES.has(file.mimetype)) {
    return cb(
      new AppError(
        400,
        'INVALID_FILE_TYPE',
        'Tipe file tidak diizinkan. Gunakan JPEG, PNG, atau PDF.'
      )
    )
  }
  return cb(null, true)
}

export const uploadDocumentMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.MAX_UPLOAD_BYTES,
  },
}).single('file')
