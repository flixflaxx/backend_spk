import { z } from 'zod'

const ROLES = ['SUPER_ADMIN', 'OPERATOR', 'VERIFIER', 'APPROVER', 'AUDITOR']
const STATUSES = ['ACTIVE', 'INACTIVE']

export const createUserSchema = {
  body: z.object({
    email: z.string().trim().email('Format email tidak valid.').max(128),
    displayName: z.string().trim().min(2, 'Nama tampilan minimal 2 karakter.').max(128),
    password: z.string().min(8, 'Password minimal 8 karakter.').max(128),
    role: z.enum(ROLES),
    status: z.enum(STATUSES).default('ACTIVE'),
    permissions: z.array(z.string().trim().min(1).max(64)).min(1, 'Minimal 1 permission wajib dipilih.'),
  }),
}

export const updateUserSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(64),
  }),
  body: z
    .object({
      displayName: z.string().trim().min(2).max(128).optional(),
      role: z.enum(ROLES).optional(),
      status: z.enum(STATUSES).optional(),
      password: z.string().min(8).max(128).optional(),
      permissions: z.array(z.string().trim().min(1).max(64)).min(1).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Minimal satu field harus dikirim untuk pembaruan.',
    }),
}

export const userIdParamSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(64),
  }),
}
