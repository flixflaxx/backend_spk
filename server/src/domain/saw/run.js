import { Fraction } from './fraction.js'

/**
 * Pure deterministic SAW calculation engine.
 * No dependency on Express or MySQL.
 *
 * @param {{
 *   period: { id: string, quota: number, quotaSembako: number, quotaPkh: number, quotaPbijk: number },
 *   criteria: Array<{ code: string, type: 'BENEFIT' | 'COST', weight: number }>,
 *   candidates: Array<{
 *     id: string,
 *     verificationStatus: string,
 *     desil?: number,
 *     assessments: Array<{ criterionCode: string, rawValue: string, status: string }>
 *   }>
 * }} input
 */
export function buildCalculationRun({ period, criteria, candidates }) {
  if (!criteria || criteria.length === 0) {
    throw new Error('CRITERIA_EMPTY: Minimal 1 kriteria diperlukan untuk perhitungan SAW.')
  }

  const weightSum = criteria.reduce((acc, c) => acc + Number(c.weight), 0)
  if (Math.abs(weightSum - 1) > 0.0001) {
    throw new Error(`WEIGHT_SUM_INVALID: Total bobot kriteria harus 1.00 (saat ini ${weightSum.toFixed(4)}).`)
  }

  const eligible = []
  const excluded = []

  for (const cand of candidates) {
    if (cand.verificationStatus !== 'VERIFIED') {
      excluded.push({ candidateId: cand.id, reason: `Status verifikasi ${cand.verificationStatus}` })
      continue
    }

    const assMap = new Map(cand.assessments.map((a) => [a.criterionCode, a]))
    let missingOrInvalid = null

    for (const crit of criteria) {
      const ass = assMap.get(crit.code)
      if (!ass || ass.status !== 'VALID' || ass.rawValue === '' || ass.rawValue === null || ass.rawValue === undefined) {
        missingOrInvalid = `Kriteria ${crit.code} kosong atau belum VALID`
        break
      }
      const num = Number(ass.rawValue)
      if (!Number.isFinite(num)) {
        missingOrInvalid = `Kriteria ${crit.code} bukan angka valid`
        break
      }
      if (crit.type === 'COST' && num <= 0) {
        missingOrInvalid = `Kriteria COST ${crit.code} harus > 0`
        break
      }
    }

    if (missingOrInvalid) {
      excluded.push({ candidateId: cand.id, reason: missingOrInvalid })
      continue
    }

    eligible.push({
      candidateId: cand.id,
      desil: cand.desil ?? 10,
      values: new Map(criteria.map((c) => [c.code, Fraction.fromNumber(assMap.get(c.code).rawValue)])),
    })
  }

  if (eligible.length === 0) {
    return {
      includedCount: 0,
      excludedCount: excluded.length,
      excluded,
      results: [],
    }
  }

  // Compute max (for BENEFIT) and min (for COST) per criterion
  const extremum = new Map()
  for (const crit of criteria) {
    let best = eligible[0].values.get(crit.code)
    for (let i = 1; i < eligible.length; i++) {
      const val = eligible[i].values.get(crit.code)
      if (crit.type === 'BENEFIT' && val.compare(best) > 0) {
        best = val
      } else if (crit.type === 'COST' && val.compare(best) < 0) {
        best = val
      }
    }
    extremum.set(crit.code, best)
  }

  // Normalize and compute preference V_i = sum(w_j * r_ij)
  const scored = eligible.map((item) => {
    let pref = new Fraction(0n, 1n)
    for (const crit of criteria) {
      const xij = item.values.get(crit.code)
      const ext = extremum.get(crit.code)
      let rij
      if (crit.type === 'BENEFIT') {
        rij = ext.num === 0n ? new Fraction(0n, 1n) : xij.div(ext)
      } else {
        rij = ext.div(xij)
      }
      const wj = Fraction.fromNumber(crit.weight)
      pref = pref.add(wj.mul(rij))
    }

    return {
      candidateId: item.candidateId,
      desil: item.desil,
      preference: pref,
      preferenceDecimal: pref.toDecimal6(),
      preferenceFraction: pref.toString(),
    }
  })

  // Deterministic sort: preference DESC, desil ASC, candidateId ASC
  scored.sort((a, b) => {
    const cmp = b.preference.compare(a.preference)
    if (cmp !== 0) return cmp
    if (a.desil !== b.desil) return a.desil - b.desil
    return a.candidateId.localeCompare(b.candidateId)
  })

  const quota = Number(period.quota || 0)
  const qSembako = Number(period.quotaSembako || 0)
  const qPkh = Number(period.quotaPkh || 0)
  const qPbijk = Number(period.quotaPbijk || 0)

  const results = scored.map((row, idx) => {
    const rankPosition = idx + 1
    const withinQuota = rankPosition <= quota
    let allocatedProgram = null

    if (withinQuota) {
      if (rankPosition <= qSembako) {
        allocatedProgram = 'SEMBAKO'
      } else if (rankPosition <= qSembako + qPkh) {
        allocatedProgram = 'PKH'
      } else if (rankPosition <= qSembako + qPkh + qPbijk) {
        allocatedProgram = 'PBI-JK'
      } else {
        allocatedProgram = 'REGULER'
      }
    }

    return {
      candidateId: row.candidateId,
      preferenceDecimal: row.preferenceDecimal,
      preferenceFraction: row.preferenceFraction,
      rankPosition,
      withinQuota: withinQuota ? 1 : 0,
      allocatedProgram,
    }
  })

  return {
    includedCount: results.length,
    excludedCount: excluded.length,
    excluded,
    results,
  }
}
