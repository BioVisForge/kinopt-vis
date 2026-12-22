import type { LoadedBundle } from '../../model/bundle'
import { num, str } from '../../transforms/table'
import { siteKey } from '../common'

export interface AlphaRow {
  key: string
  /** Label, with † if the site's α are conditional. */
  site: string
  protein: string
  psite: string | null
  kinase: string
  kinaseId: string
  alpha: number
}
export interface BetaRow {
  kinase: string
  kinaseId: string
  component: string
  isProtein: boolean
  beta: number
  lower: number
  upper: number
}

export async function alphaRows(b: LoadedBundle): Promise<AlphaRow[]> {
  const t = await b.table('edge_weights')
  const P = str(t, 'protein'), S = str(t, 'psite'), K = str(t, 'kinase'), A = num(t, 'alpha')
  return Array.from({ length: t.rows }, (_, i) => ({ key: siteKey(P[i]!, S[i]), site: b.names.site(P[i]!, S[i], true), protein: P[i]!, psite: S[i], kinase: b.names.protein(K[i]!), kinaseId: K[i]!, alpha: A[i] }))
}

export async function betaRows(b: LoadedBundle): Promise<BetaRow[]> {
  const t = await b.table('regulator_weights')
  const K = str(t, 'kinase'), C = str(t, 'component'), B = num(t, 'beta'), L = num(t, 'lower'), U = num(t, 'upper')
  return Array.from({ length: t.rows }, (_, i) => ({ kinase: b.names.protein(K[i]!), kinaseId: K[i]!, component: C[i] ?? '(protein)', isProtein: C[i] === null, beta: B[i], lower: L[i], upper: U[i] }))
}

/** A vertex α: 0 or 1 within `tol` (KinOpt's α bounds are [0, 1]). */
export function vertexClass(a: number, tol = 1e-8): 'α = 0' | 'α = 1' | 'interior' {
  return a <= tol ? 'α = 0' : a >= 1 - tol ? 'α = 1' : 'interior'
}
