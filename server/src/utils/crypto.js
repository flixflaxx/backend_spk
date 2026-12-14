import { createHash } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { env } from '../config/env.js'

const BCRYPT_ROUNDS = 10

/**
 * Hashes a plaintext password using bcrypt.
 * @param {string} password
 * @returns {Promise<string>}
 */
export async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS)
}

/**
 * Verifies a plaintext password against a bcrypt hash.
 * @param {string} password
 * @param {string} hash
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(password, hash) {
  if (!hash || !hash.startsWith('$2')) {
    return false
  }
  return bcrypt.compare(password, hash)
}

/**
 * Masks a 16-digit NIK so full plaintext NIK is never exposed.
 * Example: 3201011503740001 -> 320101******0001
 * @param {string} nik
 * @returns {string}
 */
export function maskNik(nik) {
  const clean = String(nik).trim()
  if (clean.length <= 10) {
    return '******' + clean.slice(-4)
  }
  return `${clean.slice(0, 6)}******${clean.slice(-4)}`
}

/**
 * Computes a deterministic SHA-256 lookup hash for a NIK using server pepper.
 * @param {string} nik
 * @returns {string}
 */
export function hashNikLookup(nik) {
  const clean = String(nik).trim()
  return createHash('sha256')
    .update(`${env.NIK_HASH_PEPPER}:${clean}`)
    .digest('hex')
}
