import { z } from 'zod'

export const periodAssessmentsParamSchema = {
  params: z.object({
    periodId: z.string().trim().min(1).max(64),
  }),
}

export const upsertAssessmentsSchema = {
  params: z.object({
    candidateId: z.string().trim().min(1).max(64),
  }),
  body: z.object({
    items: z
      .array(
        z.object({
          criterionCode: z.string().trim().min(1).max(16),
          rawValue: z.string().trim().max(64),
          status: z.enum(['DRAFT', 'VALID', 'INVALID']).default('VALID'),
        })
      )
      .min(1, 'Minimal 1 item penilaian wajib dikirim.'),
  }),
}
