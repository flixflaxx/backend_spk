import { z } from 'zod'

export const triggerBackupSchema = {
  body: z.object({
    retentionDays: z.coerce.number().int().min(1).max(3650).default(30),
    restoreTest: z.boolean().default(false),
    restoreTestResult: z.string().trim().max(500).nullable().optional().default(null),
  }),
}
