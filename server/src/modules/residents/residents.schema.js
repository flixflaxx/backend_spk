import { z } from 'zod'
import { emptyToUndefined } from '../../utils/zodHelpers.js'

const DTKS_STATUSES = ['TERDAFTAR', 'DALAM_PROSES', 'BELUM_TERDAFTAR']
const ELIGIBILITIES = ['PRIORITAS_UTAMA', 'PRIORITAS_SEDANG', 'CADANGAN', 'TIDAK_LAYAK']
const DOC_TYPES = ['KK', 'KTP', 'RUMAH', 'SURAT_RT']

export const listResidentsSchema = {
  query: z.object({
    search: emptyToUndefined(z.string().trim().max(128).optional()),
    desil: emptyToUndefined(z.coerce.number().int().min(1).max(10).optional()),
    rtRw: emptyToUndefined(z.string().trim().max(20).optional()),
    page: emptyToUndefined(z.coerce.number().int().min(1).default(1)),
    limit: emptyToUndefined(z.coerce.number().int().min(1).max(100).default(20)),
  }),
}

export const residentIdParamSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(64),
  }),
}

export const createResidentSchema = {
  body: z.object({
    nik: z
      .string()
      .trim()
      .regex(/^\d{16}$/, 'NIK harus terdiri dari tepat 16 digit angka.'),
    name: z.string().trim().min(2).max(128),
    birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal lahir YYYY-MM-DD.'),
    addressStreet: z.string().trim().min(3).max(255),
    addressRtRw: z.string().trim().min(3).max(20).default('001/003'),
    phone: z.string().trim().max(30).nullable().optional(),
    desil: z.coerce.number().int().min(1).max(10),
    desilLabel: z.string().trim().min(2).max(64),
    dtksStatus: z.enum(DTKS_STATUSES).default('TERDAFTAR'),
    povertyIndex: z.coerce.number().min(0).max(100).default(0),
    incomePerCapita: z.coerce.number().int().min(0).default(0),
    socialAidEligibility: z.enum(ELIGIBILITIES).default('PRIORITAS_UTAMA'),
  }),
}

export const updateResidentSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(64),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(128).optional(),
      birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      addressStreet: z.string().trim().min(3).max(255).optional(),
      addressRtRw: z.string().trim().min(3).max(20).optional(),
      phone: z.string().trim().max(30).nullable().optional(),
      desil: z.coerce.number().int().min(1).max(10).optional(),
      desilLabel: z.string().trim().min(2).max(64).optional(),
      dtksStatus: z.enum(DTKS_STATUSES).optional(),
      povertyIndex: z.coerce.number().min(0).max(100).optional(),
      incomePerCapita: z.coerce.number().int().min(0).optional(),
      socialAidEligibility: z.enum(ELIGIBILITIES).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Minimal satu field harus dikirim untuk pembaruan.',
    }),
}

export const uploadDocumentSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(64),
  }),
  body: z.object({
    docType: z.enum(DOC_TYPES),
  }),
}

export const documentParamSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(64),
    docId: z.string().trim().min(1).max(64),
  }),
}
