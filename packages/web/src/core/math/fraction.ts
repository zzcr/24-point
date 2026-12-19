export type Operator = '+' | '-' | '*' | '/';

export interface FractionData {
  n: number;
  d: number;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0 ? 1 : x;
}

/**
 * Exact rational number class to prevent floating-point inaccuracies
 * (e.g. 8 / (3 - 8/3) === 24 exactly).
 */
export class Fraction {
  readonly n: number;
  readonly d: number;

  constructor(numerator: number, denominator = 1) {
    if (denominator === 0) {
      throw new Error('Division by zero in Fraction');
    }
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator)) {
      throw new Error('Fraction numerator and denominator must be finite');
    }
    const sign = denominator < 0 ? -1 : 1;
    const rawN = Math.trunc(numerator) * sign;
    const rawD = Math.abs(Math.trunc(denominator));
    if (rawN === 0) {
      this.n = 0;
      this.d = 1;
    } else {
      const g = gcd(rawN, rawD);
      this.n = rawN / g;
      this.d = rawD / g;
    }
  }

  static fromInt(value: number): Fraction {
    return new Fraction(value, 1);
  }

  static fromData(data: FractionData): Fraction {
    return new Fraction(data.n, data.d);
  }

  toData(): FractionData {
    return { n: this.n, d: this.d };
  }

  add(other: Fraction): Fraction {
    return new Fraction(this.n * other.d + other.n * this.d, this.d * other.d);
  }

  sub(other: Fraction): Fraction {
    return new Fraction(this.n * other.d - other.n * this.d, this.d * other.d);
  }

  mul(other: Fraction): Fraction {
    return new Fraction(this.n * other.n, this.d * other.d);
  }

  div(other: Fraction): Fraction | null {
    if (other.n === 0) return null;
    return new Fraction(this.n * other.d, this.d * other.n);
  }

  apply(op: Operator, other: Fraction): Fraction | null {
    switch (op) {
      case '+':
        return this.add(other);
      case '-':
        return this.sub(other);
      case '*':
        return this.mul(other);
      case '/':
        return this.div(other);
    }
  }

  equals(other: Fraction): boolean {
    return this.n === other.n && this.d === other.d;
  }

  equalsInt(target: number): boolean {
    return this.d === 1 && this.n === target;
  }

  isInteger(): boolean {
    return this.d === 1;
  }

  isNegative(): boolean {
    return this.n < 0;
  }

  isZero(): boolean {
    return this.n === 0;
  }

  toNumber(): number {
    return this.n / this.d;
  }

  absNumber(): number {
    return Math.abs(this.n) / this.d;
  }

  toString(): string {
    return this.d === 1 ? `${this.n}` : `${this.n}/${this.d}`;
  }
}

export function formatOperatorSymbol(op: Operator): string {
  switch (op) {
    case '+':
      return '+';
    case '-':
      return '−';
    case '*':
      return '×';
    case '/':
      return '÷';
  }
}
