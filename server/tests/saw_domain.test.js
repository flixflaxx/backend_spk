import { describe, it, expect } from 'vitest'
import { Fraction } from '../src/domain/saw/fraction.js'
import { buildCalculationRun } from '../src/domain/saw/run.js'

describe('Phase 5/6: Pure SAW Domain Engine', () => {
  it('Fraction performs exact rational arithmetic without floating-point drift', () => {
    const a = Fraction.fromNumber('0.25')
    const b = Fraction.fromNumber('1000000')
    const c = Fraction.fromNumber('1500000')
    const r = b.div(c) // 2/3
    const weighted = a.mul(r) // 1/6
    expect(weighted.toString()).toBe('1/6')
    expect(weighted.toDecimal6()).toBe(0.166667)
  })

  it('buildCalculationRun excludes unverified and incomplete candidates and ranks deterministically', () => {
    const period = {
      id: 'p1',
      quota: 2,
      quotaSembako: 1,
      quotaPkh: 1,
      quotaPbijk: 0,
    }

    const criteria = [
      { code: 'C1', type: 'COST', weight: 0.5 },
      { code: 'C2', type: 'BENEFIT', weight: 0.5 },
    ]

    const candidates = [
      {
        id: 'cand-a',
        verificationStatus: 'VERIFIED',
        desil: 1,
        assessments: [
          { criterionCode: 'C1', rawValue: '1000000', status: 'VALID' },
          { criterionCode: 'C2', rawValue: '4', status: 'VALID' },
        ],
      },
      {
        id: 'cand-b',
        verificationStatus: 'VERIFIED',
        desil: 2,
        assessments: [
          { criterionCode: 'C1', rawValue: '2000000', status: 'VALID' },
          { criterionCode: 'C2', rawValue: '4', status: 'VALID' },
        ],
      },
      {
        id: 'cand-unverified',
        verificationStatus: 'PENDING',
        desil: 1,
        assessments: [
          { criterionCode: 'C1', rawValue: '500000', status: 'VALID' },
          { criterionCode: 'C2', rawValue: '5', status: 'VALID' },
        ],
      },
      {
        id: 'cand-incomplete',
        verificationStatus: 'VERIFIED',
        desil: 1,
        assessments: [{ criterionCode: 'C1', rawValue: '1000000', status: 'VALID' }],
      },
    ]

    const run = buildCalculationRun({ period, criteria, candidates })

    expect(run.includedCount).toBe(2)
    expect(run.excludedCount).toBe(2)
    expect(run.results[0].candidateId).toBe('cand-a')
    expect(run.results[0].preferenceFraction).toBe('1/1')
    expect(run.results[0].preferenceDecimal).toBe(1)
    expect(run.results[0].withinQuota).toBe(1)
    expect(run.results[0].allocatedProgram).toBe('SEMBAKO')

    expect(run.results[1].candidateId).toBe('cand-b')
    expect(run.results[1].preferenceFraction).toBe('3/4')
    expect(run.results[1].preferenceDecimal).toBe(0.75)
    expect(run.results[1].withinQuota).toBe(1)
    expect(run.results[1].allocatedProgram).toBe('PKH')
  })
})
