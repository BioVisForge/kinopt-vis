/** Multistart data: status per start, every start's α / β, and the parameter-order check (manifest.parameter_order_sha256). */
import type { LoadedBundle } from '../model/bundle'
import { bool, num, str } from '../transforms/table'
import { sha256Hex } from '../io/sha256'

export interface StartRow {
  start: number
  seed: number
  objective: number | null
  success: boolean
  residual: number | null
  kktStationarity: number | null
  kktPassed: boolean | null
  accepted: boolean
  selected: boolean
  status: 'accepted' | 'converged, not accepted' | 'not converged'
}

export async function startRows(b: LoadedBundle): Promise<StartRow[]> {
  const t = await b.table('multistart')
  const S = num(t, 'start'), SE = num(t, 'seed'), O = num(t, 'objective'), SU = bool(t, 'success'), R = num(t, 'residual'), A = bool(t, 'accepted'), SL = bool(t, 'selected')
  const KS = 'kkt_stationarity' in t.columns ? num(t, 'kkt_stationarity') : null
  const KP = 'kkt_passed' in t.columns ? bool(t, 'kkt_passed') : null
  const v = (x: number) => (Number.isFinite(x) ? x : null)
  return Array.from({ length: t.rows }, (_, i) => ({
    start: S[i], seed: SE[i], objective: v(O[i]), success: SU[i] === true, residual: v(R[i]), kktStationarity: KS ? v(KS[i]) : null, kktPassed: KP ? KP[i] : null,
    accepted: A[i] === true, selected: SL[i] === true,
    status: A[i] === true ? 'accepted' : SU[i] === true ? 'converged, not accepted' : 'not converged',
  }))
}

/** Relative objective gap up to which an accepted start counts as near-best. */
export const NEAR_BEST = 1e-3

/** Accepted starts whose objective is within `rel` of the best accepted one. "Accepted" alone does not mean "as good as the best". */
export function nearBestStarts(rows: StartRow[], rel = NEAR_BEST): Set<number> {
  const ok = rows.filter((r) => r.accepted && r.objective !== null)
  const best = Math.min(...ok.map((r) => r.objective!))
  return new Set(ok.filter((r) => r.objective! <= best + rel * Math.max(Math.abs(best), 1e-12)).map((r) => r.start))
}

export interface StartParam {
  start: number
  parameter: 'alpha' | 'beta'
  /** "α SUB1 S_10 ← ZK" or "β ZK S_1" */
  label: string
  /** The same with ids, for exports. */
  id: string
  protein: string | null
  psite: string | null
  kinase: string
  component: string | null
  value: number
}

export async function startParams(b: LoadedBundle): Promise<StartParam[]> {
  const t = await b.table('multistart_parameters')
  const S = num(t, 'start'), P = str(t, 'parameter'), PR = str(t, 'protein'), PS = str(t, 'psite'), K = str(t, 'kinase'), C = str(t, 'component'), V = num(t, 'value')
  return Array.from({ length: t.rows }, (_, i) => ({
    start: S[i], parameter: P[i] as 'alpha' | 'beta', protein: PR[i], psite: PS[i], kinase: K[i]!, component: C[i], value: V[i],
    label: P[i] === 'alpha' ? `α ${b.names.site(PR[i]!, PS[i], true)} ← ${b.names.protein(K[i]!)}` : `β ${b.names.protein(K[i]!)} ${C[i] ?? '(protein)'}`,
    id: P[i] === 'alpha' ? `alpha ${PR[i]} ${PS[i] ?? '(protein)'} ${K[i]}` : `beta ${K[i]} ${C[i] ?? '(protein)'}`,
  }))
}

/**
 * KinOpt's parameter labels (bundle/build.py): the non-null fields of ("alpha", protein, psite, kinase) or ("beta",
 * kinase, component) joined with spaces, α rows (edge_weights order) then β rows (regulator_weights order);
 * manifest.parameter_order_sha256 = sha256 of the labels joined with "\n".
 */
export async function checkParameterOrder(b: LoadedBundle): Promise<{ ok: boolean; expected: string; actual: string }> {
  const [ew, rw] = await Promise.all([b.table('edge_weights'), b.table('regulator_weights')])
  const join = (xs: (string | null)[]) => xs.filter((x) => x !== null && x !== '').join(' ')
  const labels = [
    ...Array.from({ length: ew.rows }, (_, i) => join(['alpha', str(ew, 'protein')[i], str(ew, 'psite')[i], str(ew, 'kinase')[i]])),
    ...Array.from({ length: rw.rows }, (_, i) => join(['beta', str(rw, 'kinase')[i], str(rw, 'component')[i]])),
  ]
  const bytes = new TextEncoder().encode(labels.join('\n'))
  const actual = await sha256Hex(bytes.buffer as ArrayBuffer)
  return { ok: actual === b.meta.parameterOrderSha256, expected: b.meta.parameterOrderSha256, actual }
}
