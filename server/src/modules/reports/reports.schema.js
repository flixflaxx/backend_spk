import { z } from 'zod'

export const selectionReportParamSchema = {
  params: z.object({
    runId: z.string().trim().min(1).max(64),
  }),
}

export const exportReportSchema = {
  body: z.object({
    runId: z.string().trim().min(1).max(64),
    format: z.enum(['PDF', 'CSV', 'EXCEL']).default('PDF'),
  }),
}
