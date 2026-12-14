import { z } from 'zod'

export const periodIdParamSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(64),
  }),
}

export const createPeriodSchema = {
  body: z
    .object({
      name: z.string().trim().min(3).max(160),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format startDate YYYY-MM-DD.'),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format endDate YYYY-MM-DD.'),
      quota: z.coerce.number().int().min(0).default(0),
      quotaSembako: z.coerce.number().int().min(0).default(0),
      quotaPkh: z.coerce.number().int().min(0).default(0),
      quotaPbijk: z.coerce.number().int().min(0).default(0),
      criteriaVersionId: z.string().trim().min(1).max(64).default('cv-seed-demo-1'),
    })
    .refine((d) => d.endDate >= d.startDate, {
      message: 'endDate harus sama dengan atau setelah startDate.',
      path: ['endDate'],
    }),
}

export const updateQuotaSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(64),
  }),
  body: z.object({
    quota: z.coerce.number().int().min(0),
    quotaSembako: z.coerce.number().int().min(0),
    quotaPkh: z.coerce.number().int().min(0),
    quotaPbijk: z.coerce.number().int().min(0),
  }),
}
