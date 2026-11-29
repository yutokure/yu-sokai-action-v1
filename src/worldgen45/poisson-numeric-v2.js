// Explicit Poisson numerical model. All operations below are binary64 basic
// arithmetic; no implementation-approximated transcendental is invoked. The
// input is the existing RNG angle in [0, 2π). This changes generation, and is
// never selected for legacy resources implicitly.
export const POISSON_NUMERICAL_ABI_V2 = "poisson-disk-numeric-v2";

export function poissonDirectionV2(angle) {
  if (!Number.isFinite(angle) || angle < 0 || angle >= Math.PI * 2) throw new TypeError("Poisson angle must be in [0, 2π)");
  const quadrant = Math.floor(angle / (Math.PI / 2) + 0.5);
  const x = angle - quadrant * (Math.PI / 2);
  const z = x * x;
  // Taylor kernels on [-π/4, π/4], fixed evaluation order and coefficients.
  // The first omitted terms have absolute bounds <8.4e-20 (sin) and
  // <3.3e-21 (cos); binary64 evaluation/range reduction adds its own error.
  const sin = x + x * z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z * (1 / 362880 + z * (-1 / 39916800 + z * (1 / 6227020800 + z * (-1 / 1307674368000 + z / 355687428096000)))))));
  const cos = 1 + z * (-1 / 2 + z * (1 / 24 + z * (-1 / 720 + z * (1 / 40320 + z * (-1 / 3628800 + z * (1 / 479001600 + z * (-1 / 87178291200 + z * (1 / 20922789888000 - z / 6402373705728000))))))));
  switch (quadrant % 4) {
    case 0: return { x: cos, y: sin };
    case 1: return { x: -sin, y: cos };
    case 2: return { x: -cos, y: -sin };
    default: return { x: sin, y: -cos };
  }
}

export function normalizePoissonNumericalABI(value) {
  if (value === undefined) return undefined;
  if (value !== POISSON_NUMERICAL_ABI_V2) throw new TypeError("Unsupported Poisson numericalABI");
  return value;
}
