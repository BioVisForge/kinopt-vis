/**
 * The KinOpt model, recomputed in the browser from a bundle's resim/ files and weights. A port of
 * kinopt/analysis/network.py at v0.11.0 (KinOpt's own analysis code; formulas confirmed with the KinOpt maintainers'
 * session), so that unchanged weights reproduce the bundle's tables and changed weights give what KinOpt would compute:
 *
 *   a_k(t)  = Σ_j β_kj X_kj(t)          kinase activity; null if the kinase has no β rows or none of its components
 *                                        has a series; a component without a series is skipped
 *   c_ik(t) = α_ik a_k(t)               contribution
 *   y_i(t)  = transform(Σ_k c_ik(t))    missing contributions skipped (numpy nansum); all missing → null
 *
 * AUC = trapezoid over t / (max t + 1e-12); magnitudes are AUC(|y|) and max |y|. NaN (null) propagates as in numpy.
 */

export const EPS = 1e-12
export type Transform = 'none' | 'clip' | 'softplus'

export interface Edge {
  protein: string
  /** '' for a protein row (KinOpt's _norm_id); null-psite rows map to ''. */
  psite: string
  kinase: string
  alpha: number
}
export interface Beta {
  kinase: string
  /** '' for the kinase's protein row. */
  component: string
  beta: number
}
export interface ModelInput {
  /** Time points in minutes, ascending. */
  time: number[]
  edges: Edge[]
  betas: Beta[]
  /** X_kj(t): key `${kinase}\u0000${component}` → values on `time` (NaN = missing). */
  series: Map<string, Float64Array>
}

export const seriesKey = (kinase: string, component: string) => `${kinase}\u0000${component}`
export const targetKey = (protein: string, psite: string) => `${protein}\u0000${psite}`

export function applyTransform(x: Float64Array, t: Transform): Float64Array {
  if (t === 'none') return Float64Array.from(x)
  if (t === 'clip') return x.map((v) => (Number.isNaN(v) ? NaN : Math.max(v, 0)))
  // numpy.logaddexp(0, x), computed stably
  return x.map((v) => (Number.isNaN(v) ? NaN : v > 0 ? v + Math.log1p(Math.exp(-v)) : Math.log1p(Math.exp(v))))
}

export function timeAxis(time: number[]): Float64Array {
  const m = Math.max(...time)
  return Float64Array.from(time, (t) => t / (m + EPS))
}

/** numpy.trapezoid(y, x): NaN if any y is NaN. */
export function trapezoid(y: ArrayLike<number>, x: ArrayLike<number>): number {
  let s = 0
  for (let i = 1; i < y.length; i++) s += ((x[i] - x[i - 1]) * (y[i] + y[i - 1])) / 2
  return s
}

const absArr = (y: Float64Array) => y.map(Math.abs)
/** numpy.max(|y|): NaN if any value is NaN. */
export function peakAbs(y: Float64Array): number {
  let m = -Infinity
  for (const v of y) {
    if (Number.isNaN(v)) return NaN
    if (Math.abs(v) > m) m = Math.abs(v)
  }
  return y.length ? m : NaN
}

export interface Target {
  protein: string
  psite: string
  kinases: string[]
  alpha: Float64Array
}

export class Model {
  readonly time: number[]
  readonly tAuc: Float64Array
  /** Kinases with β rows, in first-appearance order; activity null (NaN array) when unusable. */
  readonly activity = new Map<string, Float64Array>()
  readonly targets: Target[] = []
  readonly targetIndex = new Map<string, number>()

  constructor(readonly input: ModelInput) {
    this.time = input.time
    this.tAuc = timeAxis(input.time)
    const n = input.time.length
    const byKinase = new Map<string, Beta[]>()
    for (const b of input.betas) (byKinase.get(b.kinase) ?? byKinase.set(b.kinase, []).get(b.kinase)!).push(b)
    for (const [k, rows] of byKinase) {
      let act = new Float64Array(n)
      let used = 0
      for (const r of rows) {
        const y = input.series.get(seriesKey(k, r.component))
        if (y && !Number.isNaN(r.beta)) {
          act = act.map((v, i) => v + r.beta * y[i])
          used++
        }
      }
      this.activity.set(k, used ? act : new Float64Array(n).fill(NaN))
    }
    for (const e of input.edges) {
      const key = targetKey(e.protein, e.psite)
      let i = this.targetIndex.get(key)
      if (i === undefined) {
        i = this.targets.length
        this.targetIndex.set(key, i)
        this.targets.push({ protein: e.protein, psite: e.psite, kinases: [], alpha: new Float64Array(0) })
      }
      const t = this.targets[i]
      t.kinases.push(e.kinase)
      const a = new Float64Array(t.alpha.length + 1)
      a.set(t.alpha)
      a[t.alpha.length] = e.alpha
      t.alpha = a
    }
  }

  /** Contribution matrix of a target: rows = its kinases; NaN rows where the kinase has no activity. */
  contributions(t: Target): Float64Array[] {
    const n = this.time.length
    return t.kinases.map((k, i) => {
      const a = this.activity.get(k)
      if (!a || Number.isNaN(t.alpha[i])) return new Float64Array(n).fill(NaN)
      return a.map((v) => t.alpha[i] * v)
    })
  }

  /** Σ_k c_ik(t), skipping missing (NaN) entries; NaN when every row is missing (KinOpt's _sum_rows). */
  static sumRows(c: Float64Array[], n: number): Float64Array {
    const missing = c.map((r) => r.every(Number.isNaN))
    if (!c.length || missing.every(Boolean)) return new Float64Array(n).fill(NaN)
    const out = new Float64Array(n)
    for (const r of c) for (let i = 0; i < n; i++) if (!Number.isNaN(r[i])) out[i] += r[i]
    return out
  }

  prediction(t: Target, transform: Transform): Float64Array {
    return applyTransform(Model.sumRows(this.contributions(t), this.time.length), transform)
  }
}

export interface KnockoutRow {
  protein: string
  psite: string
  kinase: string
  renormalize: boolean
  baseline_auc_abs: number
  baseline_peak_abs: number
  knockout_auc_abs: number
  knockout_peak_abs: number
  delta_auc: number
  delta_peak: number
  delta_auc_abs: number
  delta_peak_abs: number
  ko_rank_site: number
}

/**
 * In-silico knockouts as kinopt.analysis.knockouts: α_ik = 0 for one kinase, the remaining α renormalised when their
 * sum exceeds 1e-12; missing kinases and NaN activity values count as 0; transform "none" in the bundle.
 * `weightsOf` lets the what-if knock out from changed weights.
 */
export function knockouts(m: Model, opts: { renormalize?: boolean; transform?: Transform } = {}): KnockoutRow[] {
  const renormalize = opts.renormalize ?? true
  const transform = opts.transform ?? 'none'
  const n = m.time.length
  const rows: KnockoutRow[] = []
  for (const t of m.targets) {
    const c = m.contributions(t)
    const missing = c.map((r) => r.every(Number.isNaN))
    const acts = t.kinases.map((k, i) => {
      if (missing[i]) return new Float64Array(n)
      const a = m.activity.get(k) ?? new Float64Array(n).fill(NaN)
      return a.map((v) => (Number.isNaN(v) ? 0 : v))
    })
    const a0 = t.alpha.map((v) => (Number.isNaN(v) ? 0 : v))
    const allMissing = missing.every(Boolean)
    const magnitudes = (w: Float64Array): [number, number] => {
      if (allMissing) return [NaN, NaN]
      const s = new Float64Array(n)
      for (let i = 0; i < w.length; i++) for (let j = 0; j < n; j++) s[j] += w[i] * acts[i][j]
      const y = applyTransform(s, transform)
      return [trapezoid(absArr(y), m.tAuc), peakAbs(y)]
    }
    const [bA, bP] = magnitudes(a0)
    const siteRows: KnockoutRow[] = []
    t.kinases.forEach((k, i) => {
      let w = Float64Array.from(a0)
      w[i] = 0
      if (renormalize) {
        const s = w.reduce((x, y) => x + y, 0)
        if (s > EPS) w = w.map((v) => v / s)
      }
      const [kA, kP] = magnitudes(w)
      siteRows.push({ protein: t.protein, psite: t.psite, kinase: k, renormalize, baseline_auc_abs: bA, baseline_peak_abs: bP, knockout_auc_abs: kA, knockout_peak_abs: kP, delta_auc: kA - bA, delta_peak: kP - bP, delta_auc_abs: bA - kA, delta_peak_abs: bP - kP, ko_rank_site: NaN })
    })
    rankMin(siteRows, (r) => r.delta_auc_abs, (r, v) => (r.ko_rank_site = v))
    rows.push(...siteRows)
  }
  return rows
}

/** pandas rank(ascending=False, method="min"); NaN values get NaN. */
export function rankMin<T>(rows: T[], get: (r: T) => number, set: (r: T, v: number) => void) {
  const vals = rows.map(get)
  for (const r of rows) {
    const v = get(r)
    if (Number.isNaN(v)) set(r, NaN)
    else set(r, 1 + vals.filter((x) => !Number.isNaN(x) && x > v).length)
  }
}

export type WindowName = 'overall' | 'early' | 'mid' | 'late'
/** kinopt.analysis.network._windows: early = first n_early indices, late = last n_late, mid = the rest (or all). */
export function windows(nT: number, nEarly = 4, nLate = 4): Record<'early' | 'mid' | 'late', number[]> {
  const ne = Math.max(1, Math.min(nEarly, nT)), nl = Math.max(1, Math.min(nLate, nT))
  const early = Array.from({ length: Math.min(ne, nT) }, (_, i) => i)
  const late = Array.from({ length: nT - Math.max(0, nT - nl) }, (_, i) => Math.max(0, nT - nl) + i)
  const used = new Set([...early, ...late])
  let mid = Array.from({ length: nT }, (_, i) => i).filter((i) => !used.has(i))
  if (!mid.length) mid = Array.from({ length: nT }, (_, i) => i)
  return { early, mid, late }
}

export interface TargetStats {
  protein: string
  psite: string
  n_kinases: number
  n_missing: number
  dominant: Record<WindowName, { kinase: string | null; share: number }>
  pred_auc_abs: number
  pred_peak_abs: number
}

/** kinopt.analysis.network._target_stats: dominance on raw contributions (|c|, missing = 0), predicted magnitudes. */
export function targetStats(m: Model, transform: Transform = 'none', nEarly = 4, nLate = 4): TargetStats[] {
  const n = m.time.length
  const W = windows(n, nEarly, nLate)
  return m.targets.map((t) => {
    const c = m.contributions(t)
    const missing = c.map((r) => r.every(Number.isNaN))
    const absC = c.map((r) => r.map((v) => (Number.isNaN(v) ? 0 : Math.abs(v))))
    const colSum = new Float64Array(n)
    for (const r of absC) for (let j = 0; j < n; j++) colSum[j] += r[j]
    const frac = absC.map((r) => r.map((v, j) => v / (colSum[j] + EPS)))
    const dominant = {} as TargetStats['dominant']
    if (t.kinases.length && !missing.every(Boolean)) {
      const tot = absC.map((r) => r.reduce((s, v) => s + v, 0))
      const all = tot.reduce((s, v) => s + v, 0)
      const j = argmax(tot)
      dominant.overall = { kinase: t.kinases[j], share: tot[j] / (all + EPS) }
      for (const name of ['early', 'mid', 'late'] as const) {
        const w = frac.map((r) => W[name].reduce((s, i) => s + r[i], 0))
        const jj = argmax(w)
        dominant[name] = { kinase: t.kinases[jj], share: w[jj] / (w.reduce((s, v) => s + v, 0) + EPS) }
      }
    } else for (const name of ['overall', 'early', 'mid', 'late'] as const) dominant[name] = { kinase: null, share: NaN }
    const pred = applyTransform(Model.sumRows(c, n), transform)
    return {
      protein: t.protein,
      psite: t.psite,
      n_kinases: t.kinases.length,
      n_missing: missing.filter(Boolean).length,
      dominant,
      pred_auc_abs: trapezoid(absArr(pred), m.tAuc),
      pred_peak_abs: pred.every(Number.isNaN) ? NaN : peakAbs(pred),
    }
  })
}

/** numpy.argmax: first index of the maximum. */
function argmax(v: ArrayLike<number>): number {
  let j = 0
  for (let i = 1; i < v.length; i++) if (v[i] > v[j]) j = i
  return j
}

export interface EdgeLoad {
  kinase: string
  protein: string
  psite: string
  alpha: number
  edge_load_auc_abs: number
  rank_in_target: number
}
/** kinopt.analysis.edge_load: AUC(|α_ik a_k(t)|) per edge and its rank within the target. */
export function edgeLoad(m: Model): EdgeLoad[] {
  const out: EdgeLoad[] = []
  for (const t of m.targets) {
    const c = m.contributions(t)
    const rows = t.kinases.map((k, i) => ({ kinase: k, protein: t.protein, psite: t.psite, alpha: t.alpha[i], edge_load_auc_abs: trapezoid(absArr(c[i]), m.tAuc), rank_in_target: NaN }))
    rankMin(rows, (r) => r.edge_load_auc_abs, (r, v) => (r.rank_in_target = v))
    out.push(...rows)
  }
  return out
}

/** kinopt.analysis.kinase_load (load part): n_targets and Σ edge load over edges with a load. */
export function kinaseLoad(m: Model): { kinase: string; n_targets: number; total_load_auc_abs: number }[] {
  const by = new Map<string, { n: number; s: number }>()
  for (const e of edgeLoad(m)) {
    if (Number.isNaN(e.edge_load_auc_abs)) continue
    const r = by.get(e.kinase) ?? by.set(e.kinase, { n: 0, s: 0 }).get(e.kinase)!
    r.n++
    r.s += e.edge_load_auc_abs
  }
  return [...by.entries()].map(([kinase, r]) => ({ kinase, n_targets: r.n, total_load_auc_abs: r.s }))
}

export interface DagEdge {
  source: string
  target: string
  source_kind: 'protein' | 'psite'
  target_kind: 'psite' | 'kinase'
  psite: string
  kinase: string | null
  weight: number
  sign: number
  delta_auc_abs: number | null
}
/**
 * kinopt.analysis.control_dag(ko, protein, topk_per_site=17, min_effect=1e-10): protein → site → kinase from the
 * knockouts of one protein; per site the top-k kinases by |ΔAUC|. Empty when the protein has no effect above min_effect.
 */
export function controlDag(ko: { protein: string; psite: string | null; kinase: string; delta_auc_abs: number }[], protein: string, topk = 17, minEffect = 1e-10): DagEdge[] {
  // KinOpt: psite.astype(str); a null psite would become the string "None" there
  const eg = ko.filter((r) => r.protein === protein && Math.abs(r.delta_auc_abs) > minEffect).map((r) => ({ ...r, ps: r.psite ?? 'None', abs: Math.abs(r.delta_auc_abs) }))
  if (!eg.length) return []
  // sort by psite ascending, |Δ| descending (stable), then top-k per psite
  const sorted = eg.map((r, i) => ({ r, i })).sort((a, b) => (a.r.ps < b.r.ps ? -1 : a.r.ps > b.r.ps ? 1 : b.r.abs - a.r.abs || a.i - b.i)).map((x) => x.r)
  const count = new Map<string, number>()
  const kept = sorted.filter((r) => {
    const c = count.get(r.ps) ?? 0
    count.set(r.ps, c + 1)
    return c < topk
  })
  const sites = [...new Set(kept.map((r) => r.ps))].sort()
  return [
    ...sites.map((s) => ({ source: protein, target: `site::${s}`, source_kind: 'protein' as const, target_kind: 'psite' as const, psite: s, kinase: null, weight: 0.5, sign: 1, delta_auc_abs: null })),
    ...kept.map((r) => ({ source: `site::${r.ps}`, target: `kin::${r.kinase}`, source_kind: 'psite' as const, target_kind: 'kinase' as const, psite: r.ps, kinase: r.kinase, weight: r.abs, sign: r.delta_auc_abs > 0 ? 1 : -1, delta_auc_abs: r.delta_auc_abs })),
  ]
}
