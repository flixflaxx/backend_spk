import mysql from 'mysql2/promise'
import { env } from './env.js'

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true,
  namedPlaceholders: false,
  timezone: 'Z',
})

/**
 * Menjalankan callback di dalam transaksi MySQL yang aman (auto commit / rollback).
 * @template T
 * @param {(conn: import('mysql2/promise').PoolConnection) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function withTransaction(fn) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const result = await fn(conn)
    await conn.commit()
    return result
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
}

/**
 * Mengecek kesiapan koneksi MySQL dengan SELECT 1.
 * @returns {Promise<boolean>}
 */
export async function checkDatabaseHealth() {
  const [rows] = await pool.execute('SELECT 1 AS ok')
  return Array.isArray(rows) && rows.length > 0
}
