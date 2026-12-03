export function bigAbs(x: bigint): bigint {
  return x < 0n ? -x : x;
}

export function bigGcd(a: bigint, b: bigint): bigint {
  let x = bigAbs(a);
  let y = bigAbs(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function bigLcm(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  return (bigAbs(a) / bigGcd(a, b)) * bigAbs(b);
}

export function randInt(min: number, max: number): bigint {
  const span = max - min + 1;
  return BigInt(min + Math.floor(Math.random() * span));
}

export class Frac {
  public readonly n: bigint;
  public readonly d: bigint;

  constructor(n: bigint, d: bigint = 1n) {
    if (d === 0n) {
      throw new Error('Division by zero in Frac');
    }
    if (n === 0n) {
      this.n = 0n;
      this.d = 1n;
      return;
    }
    const sign = d < 0n ? -1n : 1n;
    const g = bigGcd(n, d);
    this.n = (n * sign) / g;
    this.d = (d * sign) / g;
  }

  isZero(): boolean {
    return this.n === 0n;
  }

  isOne(): boolean {
    return this.n === 1n && this.d === 1n;
  }

  isNegOne(): boolean {
    return this.n === -1n && this.d === 1n;
  }

  isInt(): boolean {
    return this.d === 1n;
  }

  add(other: Frac): Frac {
    return new Frac(this.n * other.d + other.n * this.d, this.d * other.d);
  }

  sub(other: Frac): Frac {
    return new Frac(this.n * other.d - other.n * this.d, this.d * other.d);
  }

  mul(other: Frac): Frac {
    return new Frac(this.n * other.n, this.d * other.d);
  }

  mulInt(k: bigint): Frac {
    return new Frac(this.n * k, this.d);
  }

  neg(): Frac {
    return new Frac(-this.n, this.d);
  }

  abs(): Frac {
    return new Frac(bigAbs(this.n), this.d);
  }

  equals(other: Frac): boolean {
    return this.n === other.n && this.d === other.d;
  }

  toNumber(): number {
    return Number(this.n) / Number(this.d);
  }

  format(): string {
    if (this.d === 1n) return this.n.toString();
    return `${this.n.toString()}/${this.d.toString()}`;
  }

  formatMagnitude(): string {
    const absN = bigAbs(this.n);
    if (this.d === 1n) return absN.toString();
    return `${absN.toString()}/${this.d.toString()}`;
  }
}

export class LinearPoly {
  public readonly c1: Frac;
  public readonly c0: Frac;

  constructor(c1: Frac, c0: Frac) {
    this.c1 = c1;
    this.c0 = c0;
  }

  evalNum(t: number): number {
    return this.c1.toNumber() * t + this.c0.toNumber();
  }

  add(other: LinearPoly): LinearPoly {
    return new LinearPoly(this.c1.add(other.c1), this.c0.add(other.c0));
  }

  sub(other: LinearPoly): LinearPoly {
    return new LinearPoly(this.c1.sub(other.c1), this.c0.sub(other.c0));
  }

  mulInt(k: bigint): LinearPoly {
    return new LinearPoly(this.c1.mulInt(k), this.c0.mulInt(k));
  }

  equals(other: LinearPoly): boolean {
    return this.c1.equals(other.c1) && this.c0.equals(other.c0);
  }

  format(): string {
    const hasT = !this.c1.isZero();
    const hasC = !this.c0.isZero();

    if (!hasT && !hasC) return '0';
    if (!hasT) return this.c0.format();

    let tPart = '';
    if (this.c1.isOne()) {
      tPart = 't';
    } else if (this.c1.isNegOne()) {
      tPart = '-t';
    } else if (this.c1.isInt()) {
      tPart = `${this.c1.n.toString()}t`;
    } else {
      const sign = this.c1.n < 0n ? '-' : '';
      tPart = `${sign}(${this.c1.formatMagnitude()})t`;
    }

    if (!hasC) return tPart;

    const op = this.c0.n < 0n ? ' - ' : ' + ';
    return `${tPart}${op}${this.c0.formatMagnitude()}`;
  }
}

export interface PolyPoint {
  x: LinearPoly;
  y: LinearPoly;
}

export interface NumPoint {
  x: number;
  y: number;
}

export interface TriangleParams {
  a: bigint;
  b: bigint;
  u: bigint;
  v: bigint;
  f1: bigint;
  f2: bigint;
  g1: bigint;
  g2: bigint;
}

export type ScaleMode = 'scaled' | 'unscaled';

export interface TriangleSystem {
  params: TriangleParams;
  scaleMode: ScaleMode;
  reZ2: bigint;
  imZ2: bigint;
  cG: Frac;
  cI: Frac;
  cH: Frac;
  cO: Frac;
  dG: bigint;
  dI: bigint;
  dH: bigint;
  dO: bigint;
  L: bigint;
  scaleFactor: bigint;
  A: PolyPoint;
  B: PolyPoint;
  C: PolyPoint;
  M: PolyPoint;
  G: PolyPoint;
  I: PolyPoint;
  H: PolyPoint;
  O: PolyPoint;
  eulerVerified: boolean;
}

export interface EvaluatedSystem {
  A: NumPoint;
  B: NumPoint;
  C: NumPoint;
  M: NumPoint;
  G: NumPoint;
  I: NumPoint;
  H: NumPoint;
  O: NumPoint;
}

export const DEFAULT_PARAMS: TriangleParams = {
  a: 1n,
  b: 2n,
  u: 2n,
  v: 1n,
  f1: 1n,
  f2: 1n,
  g1: 2n,
  g2: -1n,
};

export const PRESET_PARAMS: Record<'p21' | 'p31' | 'p32', TriangleParams> = {
  p21: { a: 1n, b: 2n, u: 2n, v: 1n, f1: 1n, f2: 1n, g1: 2n, g2: -1n },
  p31: { a: 0n, b: 1n, u: 3n, v: 1n, f1: 1n, f2: 2n, g1: 1n, g2: -1n },
  p32: { a: -1n, b: 1n, u: 3n, v: 2n, f1: 2n, f2: -1n, g1: 1n, g2: 2n },
};

export function checkDegeneracy(p: TriangleParams): string | null {
  if (p.u === 0n || p.v === 0n) {
    return 'Gaussian components u and v must both be non-zero so the triangle does not collapse.';
  }
  if (bigAbs(p.u) === bigAbs(p.v)) {
    return 'Requires |u| ≠ |v| so Re(z²) = u² − v² ≠ 0 (otherwise base AB has zero length).';
  }
  if (p.f1 === 0n && p.f2 === 0n) {
    return 'Polynomial f(t) cannot be identically zero.';
  }
  if (p.g1 === 0n && p.g2 === 0n) {
    return 'Polynomial g(t) cannot be identically zero.';
  }
  if (p.f1 * p.g2 - p.f2 * p.g1 === 0n) {
    return 'Determinant f₁g₂ − f₂g₁ must be non-zero so f(t) and g(t) never vanish simultaneously.';
  }
  return null;
}

export function sanitizeParams(p: TriangleParams): TriangleParams {
  let u = p.u === 0n ? 2n : p.u;
  let v = p.v === 0n ? 1n : p.v;
  if (bigAbs(u) === bigAbs(v)) {
    v = v > 0n ? v + 1n : v - 1n;
    if (v === 0n) v = 2n;
  }

  let f1 = p.f1;
  let f2 = p.f2;
  let g1 = p.g1;
  let g2 = p.g2;

  if (f1 === 0n && f2 === 0n) f1 = 1n;
  if (g1 === 0n && g2 === 0n) g2 = 1n;
  if (f1 * g2 - f2 * g1 === 0n) {
    g2 = g2 + 1n;
    if (f1 * g2 - f2 * g1 === 0n) g1 = g1 + 1n;
  }

  return { a: p.a, b: p.b, u, v, f1, f2, g1, g2 };
}

export function generateRandomNonDegenerateParams(): TriangleParams {
  const a = randInt(-4, 4);
  const b = randInt(-4, 4);

  let u = 0n;
  while (u === 0n) u = randInt(-4, 4);

  let v = 0n;
  while (v === 0n || bigAbs(v) === bigAbs(u)) {
    v = randInt(-4, 4);
  }

  let f1 = 0n;
  let f2 = 0n;
  let g1 = 0n;
  let g2 = 0n;
  while (
    (f1 === 0n && f2 === 0n) ||
    (g1 === 0n && g2 === 0n) ||
    f1 * g2 - f2 * g1 === 0n
  ) {
    f1 = randInt(-3, 3);
    f2 = randInt(-3, 3);
    g1 = randInt(-3, 3);
    g2 = randInt(-3, 3);
  }

  return { a, b, u, v, f1, f2, g1, g2 };
}

export function formatLinearExpr(coeffT: bigint, constTerm: bigint): string {
  return new LinearPoly(new Frac(coeffT, 1n), new Frac(constTerm, 1n)).format();
}

export function computeTriangleSystem(
  params: TriangleParams,
  scaleMode: ScaleMode = 'scaled'
): TriangleSystem {
  const { a, b, u, v, f1, f2, g1, g2 } = params;
  const reZ2 = u * u - v * v;
  const imZ2 = 2n * u * v;

  // 1. Centroid G: c_G = Im(z^2) / 3
  const cG = new Frac(imZ2, 3n);

  // 2. Incenter I: c_I = sign(uv) * |u^2 - v^2| * min(|u|,|v|) / max(|u|,|v|)
  const signUV = u * v > 0n ? 1n : -1n;
  const absU = bigAbs(u);
  const absV = bigAbs(v);
  const minUV = absU < absV ? absU : absV;
  const maxUV = absU > absV ? absU : absV;
  const cI = new Frac(signUV * bigAbs(reZ2) * minUV, maxUV);

  // 3. Orthocenter H: c_H = (u^2 - v^2)^2 / (2uv)
  const cH = new Frac(reZ2 * reZ2, imZ2);

  // 4. Circumcenter O: c_O = (imZ2^2 - reZ2^2) / (2 * imZ2)
  const cO = new Frac(imZ2 * imZ2 - reZ2 * reZ2, 2n * imZ2);

  const dG = cG.d;
  const dI = cI.d;
  const dH = cH.d;
  const dO = cO.d;
  const L = bigLcm(bigLcm(dG, dI), bigLcm(dH, dO));
  const scaleFactor = scaleMode === 'scaled' ? L : 1n;

  function makePointAlongMB(multFrac: Frac): PolyPoint {
    const k = multFrac.mulInt(scaleFactor);
    const xPoly = new LinearPoly(k.mulInt(f1), new Frac(k.n * f2 + a * k.d, k.d));
    const yPoly = new LinearPoly(k.mulInt(g1), new Frac(k.n * g2 + b * k.d, k.d));
    return { x: xPoly, y: yPoly };
  }

  function makePointAlongV(multFrac: Frac): PolyPoint {
    const k = multFrac.mulInt(scaleFactor);
    const xPoly = new LinearPoly(k.mulInt(-g1), new Frac(k.n * -g2 + a * k.d, k.d));
    const yPoly = new LinearPoly(k.mulInt(f1), new Frac(k.n * f2 + b * k.d, k.d));
    return { x: xPoly, y: yPoly };
  }

  const A = makePointAlongMB(new Frac(-reZ2, 1n));
  const B = makePointAlongMB(new Frac(reZ2, 1n));
  const C = makePointAlongV(new Frac(imZ2, 1n));
  const M: PolyPoint = {
    x: new LinearPoly(new Frac(0n), new Frac(a)),
    y: new LinearPoly(new Frac(0n), new Frac(b)),
  };
  const G = makePointAlongV(cG);
  const I = makePointAlongV(cI);
  const H = makePointAlongV(cH);
  const O = makePointAlongV(cO);

  const eulerVerified =
    G.x.mulInt(3n).equals(H.x.add(O.x.mulInt(2n))) &&
    G.y.mulInt(3n).equals(H.y.add(O.y.mulInt(2n)));

  return {
    params,
    scaleMode,
    reZ2,
    imZ2,
    cG,
    cI,
    cH,
    cO,
    dG,
    dI,
    dH,
    dO,
    L,
    scaleFactor,
    A,
    B,
    C,
    M,
    G,
    I,
    H,
    O,
    eulerVerified,
  };
}

export function evaluateSystemAtT(sys: TriangleSystem, t: number): EvaluatedSystem {
  const evalPt = (pt: PolyPoint): NumPoint => ({
    x: pt.x.evalNum(t),
    y: pt.y.evalNum(t),
  });

  return {
    A: evalPt(sys.A),
    B: evalPt(sys.B),
    C: evalPt(sys.C),
    M: evalPt(sys.M),
    G: evalPt(sys.G),
    I: evalPt(sys.I),
    H: evalPt(sys.H),
    O: evalPt(sys.O),
  };
}
