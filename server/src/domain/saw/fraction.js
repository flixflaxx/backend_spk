/**
 * Exact rational arithmetic using BigInt so SAW preferences have zero floating-point drift.
 */

function gcd(a, b) {
  let x = a < 0n ? -a : a
  let y = b < 0n ? -b : b
  while (y !== 0n) {
    const t = x % y
    x = y
    y = t
  }
  return x === 0n ? 1n : x
}

export class Fraction {
  /**
   * @param {bigint} num
   * @param {bigint} den
   */
  constructor(num, den = 1n) {
    if (den === 0n) {
      throw new Error('Division by zero in Fraction')
    }
    const sign = den < 0n ? -1n : 1n
    const n = num * sign
    const d = den * sign
    const g = gcd(n, d)
    this.num = n / g
    this.den = d / g
  }

  /**
   * Parses a decimal or integer number/string (e.g. "0.25", "1000000", 1.5) into an exact Fraction.
   * @param {number | string} value
   * @returns {Fraction}
   */
  static fromNumber(value) {
    const str = String(value).trim()
    if (!/^-?\d+(\.\d+)?$/.test(str)) {
      throw new Error(`Invalid numeric value for Fraction: ${value}`)
    }
    const neg = str.startsWith('-')
    const unsigned = neg ? str.slice(1) : str
    const [intPart, decPart = ''] = unsigned.split('.')
    const scale = 10n ** BigInt(decPart.length)
    const num = BigInt(intPart + decPart) * (neg ? -1n : 1n)
    return new Fraction(num, scale)
  }

  add(other) {
    return new Fraction(
      this.num * other.den + other.num * this.den,
      this.den * other.den
    )
  }

  mul(other) {
    return new Fraction(this.num * other.num, this.den * other.den)
  }

  div(other) {
    if (other.num === 0n) {
      throw new Error('Division by zero in Fraction.div')
    }
    return new Fraction(this.num * other.den, this.den * other.num)
  }

  /**
   * Compares two fractions: returns >0 if this > other, <0 if this < other, 0 if equal.
   * @param {Fraction} other
   * @returns {number}
   */
  compare(other) {
    const diff = this.num * other.den - other.num * this.den
    if (diff > 0n) return 1
    if (diff < 0n) return -1
    return 0
  }

  toString() {
    if (this.den === 1n) return `${this.num}/1`
    return `${this.num}/${this.den}`
  }

  /**
   * Converts to a rounded decimal with 6 decimal places (matching DECIMAL(10,6)).
   * @returns {number}
   */
  toDecimal6() {
    const scaled = (this.num * 10000000n) / this.den
    const lastDigit = scaled % 10n
    let rounded = scaled / 10n
    if (lastDigit >= 5n) {
      rounded += 1n
    }
    return Number(rounded) / 1000000
  }
}
