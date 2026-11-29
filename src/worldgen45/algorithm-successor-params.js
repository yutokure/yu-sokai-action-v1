import { normalizePoissonNumericalABI } from "./poisson-numeric-v2.js";

export const WFC_OVERLAPPING_STRICT_ABI = "wfc-overlapping-strict-v1";

export function validateKernelSuccessorParams(kind, params) {
  if (params?.completionABI !== undefined) {
    if (kind !== "wfc-overlapping" || params.completionABI !== WFC_OVERLAPPING_STRICT_ABI) {
      throw new TypeError("completionABI requires wfc-overlapping-strict-v1 on wfc-overlapping");
    }
  }
  if (params?.numericalABI !== undefined) {
    if (kind !== "poisson-disk") throw new TypeError("numericalABI is supported only by poisson-disk");
    normalizePoissonNumericalABI(params.numericalABI);
  }
}
