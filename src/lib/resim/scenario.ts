/**
 * What-if edits on the model input. The same edits are applied in Python by tests/reference/compute_reference.py
 * before calling KinOpt's own kinopt.analysis functions, so every scenario has a reference.
 */
import { EPS, type ModelInput, type Transform } from './engine'

export type Edit =
  | { op: 'alpha'; protein: string; psite: string; kinase: string; value: number; renormalize: boolean }
  | { op: 'beta'; kinase: string; component: string; value: number; renormalize: boolean }
  /** KinOpt's knockout convention, for every site of the kinase: α = 0, the rest divided by their sum if > 1e-12. */
  | { op: 'knockout_kinase'; kinase: string }
  /** Scale the kinase's activity by `factor` (all its β), no renormalisation. */
  | { op: 'inhibit'; kinase: string; factor: number }
  /** α and β of one multistart start (multistart_parameters). */
  | { op: 'start'; start?: number; alpha: { protein: string; psite: string; kinase: string; value: number }[]; beta: { kinase: string; component: string; value: number }[] }

export interface Scenario {
  id: string
  edits: Edit[]
  transform?: Transform
}

/** Set one weight of a group; with `renormalize`, scale the others so the group sums to 1 (if they sum to > 0). */
function setInGroup<T>(rows: T[], inGroup: (r: T) => boolean, isTarget: (r: T) => boolean, get: (r: T) => number, set: (r: T, v: number) => T, value: number, renormalize: boolean): T[] {
  const others = rows.filter((r) => inGroup(r) && !isTarget(r)).reduce((s, r) => s + get(r), 0)
  const f = renormalize && others > 0 ? (1 - value) / others : 1
  return rows.map((r) => (!inGroup(r) ? r : isTarget(r) ? set(r, value) : set(r, get(r) * f)))
}

export function applyEdits(input: ModelInput, edits: Edit[]): ModelInput {
  let edges = input.edges.map((e) => ({ ...e }))
  let betas = input.betas.map((b) => ({ ...b }))
  for (const e of edits) {
    if (e.op === 'alpha')
      edges = setInGroup(edges, (r) => r.protein === e.protein && r.psite === e.psite, (r) => r.kinase === e.kinase, (r) => r.alpha, (r, v) => ({ ...r, alpha: v }), e.value, e.renormalize)
    else if (e.op === 'beta')
      betas = setInGroup(betas, (r) => r.kinase === e.kinase, (r) => r.component === e.component, (r) => r.beta, (r, v) => ({ ...r, beta: v }), e.value, e.renormalize)
    else if (e.op === 'knockout_kinase') {
      const sites = new Set(edges.filter((r) => r.kinase === e.kinase).map((r) => `${r.protein}\u0000${r.psite}`))
      for (const s of sites) {
        const grp = edges.filter((r) => `${r.protein}\u0000${r.psite}` === s)
        for (const r of grp) if (r.kinase === e.kinase) r.alpha = 0
        const sum = grp.reduce((t, r) => t + (Number.isNaN(r.alpha) ? 0 : r.alpha), 0)
        if (sum > EPS) for (const r of grp) r.alpha = r.alpha / sum
      }
    } else if (e.op === 'inhibit') betas = betas.map((b) => (b.kinase === e.kinase ? { ...b, beta: b.beta * e.factor } : b))
    else if (e.op === 'start') {
      const a = new Map(e.alpha.map((x) => [`${x.protein}\u0000${x.psite}\u0000${x.kinase}`, x.value]))
      const b = new Map(e.beta.map((x) => [`${x.kinase}\u0000${x.component}`, x.value]))
      edges = edges.map((r) => ({ ...r, alpha: a.get(`${r.protein}\u0000${r.psite}\u0000${r.kinase}`) ?? NaN }))
      betas = betas.map((r) => ({ ...r, beta: b.get(`${r.kinase}\u0000${r.component}`) ?? NaN }))
    }
  }
  return { ...input, edges, betas }
}
