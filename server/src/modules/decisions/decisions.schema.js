import { z } from 'zod'

export const runDecisionsParamSchema = {
  params: z.object({
    runId: z.string().trim().min(1).max(64),
  }),
}

export const createDecisionsSchema = {
  params: z.object({
    runId: z.string().trim().min(1).max(64),
  }),
  body: z.object({
    decreeNumber: z.string().trim().min(3, 'Nomor SK wajib diisi.').max(64),
    items: z
      .array(
        z.object({
          candidateId: z.string().trim().min(1).max(64),
          decisionStatus: z.enum(['APPROVED', 'REJECTED', 'WAITLIST']),
          allocatedProgram: z.string().trim().max(32).nullable().optional().default(null),
          decisionReason: z.string().trim().min(3, 'Alasan keputusan wajib diisi.').max(1000),
        })
      )
      .min(1, 'Minimal 1 keputusan calon wajib dikirim.'),
  }),
}
