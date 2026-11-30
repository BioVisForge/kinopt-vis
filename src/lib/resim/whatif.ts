/**
 * What-if summary: the baseline model (the bundle's weights) against a scenario (edits, transform), per site and pooled.
 * Every number comes from the engine (src/lib/resim/engine.ts, parity-tested against KinOpt).
 */
import { Model, applyTransform, trapezoid, peakAbs, targetStats, EPS, type ModelInput, type Transform } from './engine'
import { applyEdits, type Edit } from './scenario'

export interface SiteChange {
  protein: string
  psite: string
  baselineAuc: number
  modifiedAuc: number
  /** baseline − modified of |AUC|, KinOpt's knockout sign: positive = the edit lowers the site. */
  deltaAuc: number
  deltaPeak: number
  dominantBefore: string | null
  dominantAfter: string | null
  sumAlpha: number
}

export interface WhatIfResult {
  time: number[]
  baseline: Model
  modified: Model
  transform: Transform
  sites: SiteChange[]
  /** Per site and time, for the plot. */
  curves: Map<string, { baseline: Float64Array; modified: Float64Array }>
  /** Σβ per kinase after the edits, and β outside its bounds. */
  betaSums: { kinase: string; sum: number }[]
  violations: string[]
  fit: { baseline: Fit; modified: Fit } | null
}

export interface Fit {
  n: number
  sse: number
  rmse: number
  /** 1 − SSE / SS_tot about the pooled mean of the observed values (KinOpt's "R-squared"). */
  r2: number
}

const key = (p: string, s: string) => `${p}\u0000${s}`

export function fitOf(m: Model, transform: Transform, observed: Map<string, Float64Array>): Fit | null {
  const res: number[] = []
  const obs: number[] = []
  for (const t of m.targets) {
    const o = observed.get(key(t.protein, t.psite))
    if (!o) continue
    const y = m.prediction(t, transform)
    for (let i = 0; i < y.length; i++) if (Number.isFinite(o[i]) && Number.isFinite(y[i])) {
      res.push(o[i] - y[i])
      obs.push(o[i])
    }
  }
  if (!res.length) return null
  const sse = res.reduce((s, r) => s + r * r, 0)
  const mean = obs.reduce((s, x) => s + x, 0) / obs.length
  const sst = obs.reduce((s, x) => s + (x - mean) ** 2, 0)
  return { n: res.length, sse, rmse: Math.sqrt(sse / res.length), r2: sst > 0 ? 1 - sse / sst : NaN }
}

export function runWhatIf(input: ModelInput, runTransform: Transform, edits: Edit[], transform: Transform | null, observed: Map<string, Float64Array>, bounds: Map<string, [number, number]>): WhatIfResult {
  const t = transform ?? runTransform
  const baseline = new Model(input)
  const modInput = applyEdits(input, edits)
  const modified = new Model(modInput)
  // KinOpt's argmax names the first kinase even when every contribution is 0 (share 0): report none then
  const dom = (m: Model) => new Map(targetStats(m, 'none').map((s) => [key(s.protein, s.psite), s.dominant.overall.share > 0 ? s.dominant.overall.kinase : null]))
  const domB = dom(baseline)
  const domM = dom(modified)
  const curves = new Map<string, { baseline: Float64Array; modified: Float64Array }>()
  const sites: SiteChange[] = baseline.targets.map((tb, i) => {
    const tm = modified.targets[i]
    const yb = baseline.prediction(tb, runTransform)
    const ym = modified.prediction(tm, t)
    curves.set(key(tb.protein, tb.psite), { baseline: yb, modified: ym })
    const ab = trapezoid(yb.map(Math.abs), baseline.tAuc), am = trapezoid(ym.map(Math.abs), modified.tAuc)
    return {
      protein: tb.protein, psite: tb.psite, baselineAuc: ab, modifiedAuc: am, deltaAuc: ab - am, deltaPeak: peakAbs(yb) - peakAbs(ym),
      dominantBefore: domB.get(key(tb.protein, tb.psite)) ?? null, dominantAfter: domM.get(key(tb.protein, tb.psite)) ?? null,
      sumAlpha: tm.alpha.reduce((s, a) => s + (Number.isNaN(a) ? 0 : a), 0),
    }
  })
  const bs = new Map<string, number>()
  const violations: string[] = []
  for (const b of modInput.betas) {
    bs.set(b.kinase, (bs.get(b.kinase) ?? 0) + (Number.isNaN(b.beta) ? 0 : b.beta))
    const bd = bounds.get(`${b.kinase}\u0000${b.component}`)
    if (bd && (b.beta < bd[0] - 1e-12 || b.beta > bd[1] + 1e-12)) violations.push(`β ${b.kinase} ${b.component || '(protein)'} = ${b.beta.toPrecision(4)} outside [${bd[0]}, ${bd[1]}]`)
  }
  for (const e of modInput.edges) if (e.alpha < -EPS || e.alpha > 1 + 1e-12) violations.push(`α ${e.protein} ${e.psite} ← ${e.kinase} = ${e.alpha.toPrecision(4)} outside [0, 1]`)
  for (const s of sites) if (Math.abs(s.sumAlpha - 1) > 1e-9 && s.sumAlpha > EPS) violations.push(`Σα of ${s.protein} ${s.psite} = ${s.sumAlpha.toPrecision(6)} (≠ 1)`)
  const betaSums = [...bs.entries()].map(([kinase, sum]) => ({ kinase, sum }))
  for (const b of betaSums) if (Math.abs(b.sum - 1) > 1e-9) violations.push(`Σβ of ${b.kinase} = ${b.sum.toPrecision(6)} (≠ 1)`)
  const fb = fitOf(baseline, runTransform, observed), fm = fitOf(modified, t, observed)
  void applyTransform
  return { time: input.time, baseline, modified, transform: t, sites, curves, betaSums, violations, fit: fb && fm ? { baseline: fb, modified: fm } : null }
}

/** Scenario ↔ URL: base64url of JSON (shareable what-if links). */
export function encodeScenario(s: { edits: Edit[]; transform: Transform | null }): string {
  const b = btoa(unescape(encodeURIComponent(JSON.stringify(s))))
  return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function decodeScenario(x: string): { edits: Edit[]; transform: Transform | null } | null {
  try {
    const s = JSON.parse(decodeURIComponent(escape(atob(x.replace(/-/g, '+').replace(/_/g, '/')))))
    return Array.isArray(s.edits) ? { edits: s.edits, transform: s.transform ?? null } : null
  } catch {
    return null
  }
}
