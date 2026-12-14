import { z } from 'zod'
import { emptyToUndefined } from '../../utils/zodHelpers.js'

const VERIFICATION_STATUSES = ['PENDING', 'VERIFIED', 'REVISION_REQUIRED', 'REJECTED']

export const listCandidatesSchema = {
  query: z.object({
    periodId: emptyToUndefined(z.string().trim().max(64).optional()),
    verificationStatus: emptyToUndefined(z.enum(VERIFICATION_STATUSES).optional()),
  }),
}

export const registerCandidateSchema = {
  body: z.object({
    residentId: z.string().trim().min(1).max(64),
    periodId: z.string().trim().min(1).max(64),
  }),
}

export const verifyCandidateSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(64),
  }),
  body: z
    .object({
      verificationStatus: z.enum(['VERIFIED', 'REVISION_REQUIRED', 'REJECTED']),
      verificationNotes: z.string().trim().max(1000).optional().default(''),
    })
    .refine(
      (d) =>
        d.verificationStatus === 'VERIFIED' ||
        (d.verificationNotes && d.verificationNotes.trim().length > 0),
      {
        message: 'verificationNotes wajib diisi saat status REVISION_REQUIRED atau REJECTED.',
        path: ['verificationNotes'],
      }
    ),
}
