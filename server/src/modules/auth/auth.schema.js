import { z } from 'zod'

export const loginSchema = {
  body: z.object({
    email: z.string().trim().email('Format email tidak valid.'),
    password: z.string().min(1, 'Password wajib diisi.'),
  }),
}
