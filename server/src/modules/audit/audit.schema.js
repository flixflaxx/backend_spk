import { z } from 'zod'
import { emptyToUndefined } from '../../utils/zodHelpers.js'

export const listAuditSchema = {
  query: z.object({
    action: emptyToUndefined(z.string().trim().max(64).optional()),
    actorId: emptyToUndefined(z.string().trim().max(64).optional()),
    from: emptyToUndefined(z.string().regex(/^\d{4}-\d{2}-\d{2}/).optional()),
    to: emptyToUndefined(z.string().regex(/^\d{4}-\d{2}-\d{2}/).optional()),
    page: emptyToUndefined(z.coerce.number().int().min(1).default(1)),
    limit: emptyToUndefined(z.coerce.number().int().min(1).max(100).default(20)),
  }),
}
