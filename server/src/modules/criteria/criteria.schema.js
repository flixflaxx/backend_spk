import { z } from 'zod'

const subcriterionRuleSchema = z.object({
  categoryLabel: z.string().trim().min(1).max(160),
  rawScore: z.string().trim().min(1).max(32),
  priorityImpact: z.string().trim().min(1).max(160),
  sortOrder: z.coerce.number().int().min(1).default(1),
})

export const criterionCodeParamSchema = {
  params: z.object({
    code: z.string().trim().min(1).max(16),
  }),
}

export const createCriterionSchema = {
  body: z.object({
    code: z.string().trim().min(1).max(16).regex(/^[A-Za-z0-9_-]+$/, 'Kode kriteria hanya boleh alfanumerik.'),
    name: z.string().trim().min(2).max(128),
    type: z.enum(['BENEFIT', 'COST']),
    weight: z.coerce.number().positive().max(1),
    unit: z.string().trim().min(1).max(64),
    scaleMin: z.coerce.number().int().nullable().optional().default(null),
    scaleMax: z.coerce.number().int().nullable().optional().default(null),
    sortOrder: z.coerce.number().int().min(1).default(1),
    subcriteriaRules: z.array(subcriterionRuleSchema).optional().default([]),
  }),
}

export const updateCriterionSchema = {
  params: z.object({
    code: z.string().trim().min(1).max(16),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(128).optional(),
      type: z.enum(['BENEFIT', 'COST']).optional(),
      weight: z.coerce.number().positive().max(1).optional(),
      unit: z.string().trim().min(1).max(64).optional(),
      scaleMin: z.coerce.number().int().nullable().optional(),
      scaleMax: z.coerce.number().int().nullable().optional(),
      sortOrder: z.coerce.number().int().min(1).optional(),
    })
    .refine((d) => Object.keys(d).length > 0, {
      message: 'Minimal satu field harus dikirim untuk pembaruan.',
    }),
}

export const replaceSubcriteriaSchema = {
  params: z.object({
    code: z.string().trim().min(1).max(16),
  }),
  body: z.object({
    rules: z.array(subcriterionRuleSchema),
  }),
}
