/**
 * Site series: observed and estimated joined per (protein, psite, time), residual = observed − estimated (as KinOpt's
 * params.py and fit analysis compute it). Nulls stay null: a missing observation gives a null residual, never 0.
 */
import type { Table } from '../model/types'
import { num, str } from '../transforms/table'
import { siteKey, siteLabel } from '../panels/common'
import type { Names } from '../model/names'

export interface SitePoint {
  key: string
  site: string
  protein: string
  psite: string | null
  time: number
  obs: number | null
  est: number | null
  resid: number | null
}

const val = (x: number) => (Number.isFinite(x) ? x : null)

export function sitePoints(observed: Table, estimated: Table, names?: Names): SitePoint[] {
  const labelOf = (p: string, s: string | null) => names?.site(p, s) ?? siteLabel(p, s)
  const ests = new Map<string, number | null>()
  {
    const E = str(estimated, 'entity'), S = str(estimated, 'site'), T = num(estimated, 'time'), V = num(estimated, 'value')
    for (let i = 0; i < estimated.rows; i++) ests.set(`${siteKey(E[i]!, S[i])}@${T[i]}`, val(V[i]))
  }
  const E = str(observed, 'entity'), S = str(observed, 'site'), T = num(observed, 'time'), V = num(observed, 'value')
  const out: SitePoint[] = []
  const seen = new Set<string>()
  for (let i = 0; i < observed.rows; i++) {
    const key = siteKey(E[i]!, S[i])
    const id = `${key}@${T[i]}`
    seen.add(id)
    const obs = val(V[i])
    const est = ests.has(id) ? ests.get(id)! : null
    out.push({ key, site: labelOf(E[i]!, S[i]), protein: E[i]!, psite: S[i], time: T[i], obs, est, resid: obs !== null && est !== null ? obs - est : null })
  }
  // estimated points without an observed row (kept: they are part of the fit's output)
  {
    const E2 = str(estimated, 'entity'), S2 = str(estimated, 'site'), T2 = num(estimated, 'time'), V2 = num(estimated, 'value')
    for (let i = 0; i < estimated.rows; i++) {
      const key = siteKey(E2[i]!, S2[i])
      if (seen.has(`${key}@${T2[i]}`)) continue
      out.push({ key, site: labelOf(E2[i]!, S2[i]), protein: E2[i]!, psite: S2[i], time: T2[i], obs: null, est: val(V2[i]), resid: null })
    }
  }
  return out.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.time - b.time))
}

export interface SiteFit {
  key: string
  site: string
  n: number
  sse: number
  rmse: number
  /** 1 − SS_res / SS_tot of the site's observed values (KinOpt's "R-squared" definition); null if SS_tot = 0. */
  r2: number | null
  /** Σ (observed − estimated) over time. */
  residSum: number
}

export function siteFits(points: SitePoint[]): SiteFit[] {
  const by = new Map<string, SitePoint[]>()
  for (const p of points) if (p.resid !== null) (by.get(p.key) ?? by.set(p.key, []).get(p.key)!).push(p)
  return [...by.entries()].map(([key, ps]) => {
    const n = ps.length
    const m = ps.reduce((s, p) => s + p.obs!, 0) / n
    let sse = 0, sst = 0, rs = 0
    for (const p of ps) {
      sse += p.resid! * p.resid!
      sst += (p.obs! - m) ** 2
      rs += p.resid!
    }
    return { key, site: ps[0].site, n, sse, rmse: Math.sqrt(sse / n), r2: sst > 0 ? 1 - sse / sst : null, residSum: rs }
  })
}

/** Per time point across sites: bias (mean residual), variance (ddof 0, as numpy), mean |residual|. */
export function residualsByTime(points: SitePoint[]): { time: number; n: number; bias: number; variance: number; mae: number }[] {
  const by = new Map<number, number[]>()
  for (const p of points) if (p.resid !== null) (by.get(p.time) ?? by.set(p.time, []).get(p.time)!).push(p.resid)
  return [...by.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([time, r]) => {
      const n = r.length
      const bias = r.reduce((s, x) => s + x, 0) / n
      return { time, n, bias, variance: r.reduce((s, x) => s + (x - bias) ** 2, 0) / n, mae: r.reduce((s, x) => s + Math.abs(x), 0) / n }
    })
}

const cache = new WeakMap<object, Promise<SitePoint[]>>()
/** Site points of a bundle, computed once per bundle. */
export function loadSitePoints(b: { names?: Names; table(n: string): Promise<Table> }): Promise<SitePoint[]> {
  let p = cache.get(b)
  if (!p) {
    p = Promise.all([b.table('observed'), b.table('estimated')]).then(([o, e]) => sitePoints(o, e, b.names))
    cache.set(b, p)
  }
  return p
}

/** The site the context bar names, or the first site with points. */
export function currentSite(points: SitePoint[], key: string | null): string {
  if (key && points.some((p) => p.key === key)) return key
  return points[0]?.key ?? ''
}
