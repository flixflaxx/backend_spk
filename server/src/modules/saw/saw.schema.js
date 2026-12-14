import { z } from 'zod'
import { emptyToUndefined } from '../../utils/zodHelpers.js'

export const listRunsSchema = {
  query: z.object({
    periodId: emptyToUndefined(z.string().trim().max(64).optional()),
  }),
}

export const runIdParamSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(64),
  }),
}

export const executeSawSchema = {
  params: z.object({
    periodId: z.string().trim().min(1).max(64),
  }),
}
