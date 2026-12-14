import { pool } from '../config/database.js'
import { hashPassword } from '../utils/crypto.js'

async function seedDevPasswords() {
  const defaultPassword = 'password123'
  const hash = await hashPassword(defaultPassword)

  const [result] = await pool.execute(
    `UPDATE users
     SET password_hash = ?
     WHERE password_hash LIKE '$demo$%'`,
    [hash]
  )

  console.info(`Updated ${result.affectedRows} demo user(s) with bcrypt password hash.`)
  await pool.end()
}

seedDevPasswords().catch((err) => {
  console.error('Failed to seed dev passwords:', err)
  process.exit(1)
})
