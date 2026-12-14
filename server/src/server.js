import app from './app.js'
import { env } from './config/env.js'
import { pool } from './config/database.js'

const server = app.listen(env.PORT, () => {
  console.info(`SPK Bansos API server running on http://localhost:${env.PORT} (${env.NODE_ENV})`)
})

async function shutdown(signal) {
  console.info(`${signal} received. Shutting down gracefully...`)
  server.close(async () => {
    try {
      await pool.end()
      console.info('MySQL connection pool closed.')
      process.exit(0)
    } catch (err) {
      console.error('Error closing MySQL pool:', err)
      process.exit(1)
    }
  })
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
