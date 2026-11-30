/**
 * Run comparison A vs B for KinOpt bundles. Alignment rules from phoskintime-vis (transforms/compare.ts): parameters are
 * paired by position when both bundles have the same parameter_order_sha256 (names checked), otherwise by name, and
 * rows present in only one run are listed, never dropped. Adapted from phoskintime-vis src/lib/derive/compare.ts.
 */
import type { LoadedBundle } from '../model/bundle'
import { alignParameters, type Alignment, type ParamDelta } from '../transforms/compare'
import { bool, num, str } from '../transforms/table'
import { loadSitePoints } from './sites'
import { siteKey, siteLabel } from '../panels/common'

export interface RunInfo {
  label: string
  bundleId: string
  kinopt: string
  commit: string | null
  transform: string | null
  method: string
  nStarts: string
  config: string
  verified: boolean
  selectedStart: number | null
}

export interface PairRow {
  key: string
  a: number | null
  b: number | null
  delta: number | null
}

export interface Comparison {
  a: RunInfo
  b: RunInfo
  sameConfig: boolean
  configDiff: { key: string; a: string; b: string }[]
  params: Alignment<ParamDelta>
  fit: (PairRow & { site: string; siteKey: string; time: number; observed: number | null })[]
  metrics: (PairRow & { metric: string })[]
  knockouts: (PairRow & { site: string; kinase: string })[]
  objectives: { run: 'A' | 'B'; start: number; objective: number; accepted: boolean; selected: boolean }[]
  checks: { check: string; a: string; b: string }[]
  sitesOnlyA: string[]
  sitesOnlyB: string[]
}

const info = (b: LoadedBundle): RunInfo => ({
  label: b.label,
  bundleId: b.meta.bundleId,
  kinopt: b.meta.kinoptVersion,
  commit: b.meta.gitCommit,
  transform: b.meta.modelVariant,
  method: String(b.meta.config.method ?? '—'),
  nStarts: String(b.meta.config.n_starts ?? '—'),
  config: b.meta.configSha256,
  verified: b.verified,
  selectedStart: b.meta.selectedStart,
})
const v = (x: number) => (Number.isFinite(x) ? x : null)
const d = (a: number | null, b: number | null) => (a !== null && b !== null ? b - a : null)

async function paramValues(b: LoadedBundle) {
  const [ew, rw] = await Promise.all([b.table('edge_weights'), b.table('regulator_weights')])
  return [
    ...Array.from({ length: ew.rows }, (_, i) => ({ name: `α ${siteLabel(str(ew, 'protein')[i]!, str(ew, 'psite')[i])} ← ${str(ew, 'kinase')[i]}`, value: num(ew, 'alpha')[i], group: 'alpha' })),
    ...Array.from({ length: rw.rows }, (_, i) => ({ name: `β ${str(rw, 'kinase')[i]} ${str(rw, 'component')[i] ?? '(protein)'}`, value: num(rw, 'beta')[i], group: 'beta' })),
  ]
}

function pair<T>(a: Map<string, T>, b: Map<string, T>, val: (t: T) => number | null) {
  const keys = [...new Set([...a.keys(), ...b.keys()])]
  return keys.map((k) => {
    const x = a.has(k) ? val(a.get(k)!) : null
    const y = b.has(k) ? val(b.get(k)!) : null
    return { key: k, a: x, b: y, delta: d(x, y) }
  })
}

async function passCount(b: LoadedBundle, table: string): Promise<string> {
  if (!b.hasTable(table)) return 'absent'
  const t = await b.table(table)
  const p = bool(t, 'passed')
  return `${p.filter((x) => x === true).length}/${t.rows}`
}

export async function compareRuns(A: LoadedBundle, B: LoadedBundle): Promise<Comparison> {
  const [pa, pb, sa, sb] = await Promise.all([paramValues(A), paramValues(B), loadSitePoints(A), loadSitePoints(B)])
  const params = alignParameters(pa, pb, A.meta.parameterOrderSha256, B.meta.parameterOrderSha256)
  const ia = new Map(sa.map((p) => [`${p.key}@${p.time}`, p])), ib = new Map(sb.map((p) => [`${p.key}@${p.time}`, p]))
  const fit = pair(ia, ib, (p) => p.est).map((r) => {
    const p = ia.get(r.key) ?? ib.get(r.key)!
    return { ...r, site: p.site, siteKey: p.key, time: p.time, observed: (ia.get(r.key) ?? ib.get(r.key))!.obs }
  })
  const metricMap = async (b: LoadedBundle) => {
    const t = await b.table('metrics')
    return new Map(str(t, 'metric').map((m, i) => [m!, v(num(t, 'value')[i])]))
  }
  const [ma, mb] = await Promise.all([metricMap(A), metricMap(B)])
  const metrics = pair(ma, mb, (x) => x).filter((r) => r.a !== null || r.b !== null).map((r) => ({ ...r, metric: r.key }))
  const koMap = async (b: LoadedBundle) => {
    if (!b.hasTable('knockouts')) return new Map<string, { site: string; kinase: string; v: number | null }>()
    const t = await b.table('knockouts')
    return new Map(Array.from({ length: t.rows }, (_, i) => [`${siteKey(str(t, 'protein')[i]!, str(t, 'psite')[i])}|${str(t, 'kinase')[i]}`, { site: siteLabel(str(t, 'protein')[i]!, str(t, 'psite')[i]), kinase: str(t, 'kinase')[i]!, v: v(num(t, 'delta_auc_abs')[i]) }]))
  }
  const [ka, kb] = await Promise.all([koMap(A), koMap(B)])
  const knockouts = pair(ka, kb, (x) => x.v).map((r) => ({ ...r, site: (ka.get(r.key) ?? kb.get(r.key))!.site, kinase: (ka.get(r.key) ?? kb.get(r.key))!.kinase }))
  const obj = async (b: LoadedBundle, run: 'A' | 'B') => {
    const t = await b.table('multistart')
    return Array.from({ length: t.rows }, (_, i) => ({ run, start: num(t, 'start')[i], objective: num(t, 'objective')[i], accepted: bool(t, 'accepted')[i] === true, selected: bool(t, 'selected')[i] === true })).filter((r) => Number.isFinite(r.objective))
  }
  const objectives = [...(await obj(A, 'A')), ...(await obj(B, 'B'))]
  const checks = [
    { check: 'constraint checks passed', a: await passCount(A, 'constraint_checks'), b: await passCount(B, 'constraint_checks') },
    { check: 'KKT conditions passed', a: await passCount(A, 'kkt_conditions'), b: await passCount(B, 'kkt_conditions') },
    { check: 'sites reproduced', a: A.hasTable('reconstruction') ? `${bool(await A.table('reconstruction'), 'reproduced').filter(Boolean).length}/${(await A.table('reconstruction')).rows}` : 'absent', b: B.hasTable('reconstruction') ? `${bool(await B.table('reconstruction'), 'reproduced').filter(Boolean).length}/${(await B.table('reconstruction')).rows}` : 'absent' },
  ]
  const ca = A.meta.config, cb = B.meta.config
  const configDiff = [...new Set([...Object.keys(ca), ...Object.keys(cb)])].sort().filter((k) => JSON.stringify(ca[k]) !== JSON.stringify(cb[k])).map((k) => ({ key: k, a: JSON.stringify(ca[k]) ?? '—', b: JSON.stringify(cb[k]) ?? '—' }))
  const sitesA = new Set(sa.map((p) => p.site)), sitesB = new Set(sb.map((p) => p.site))
  return {
    a: info(A),
    b: info(B),
    sameConfig: A.meta.configSha256 === B.meta.configSha256,
    configDiff,
    params,
    fit,
    metrics,
    knockouts,
    objectives,
    checks,
    sitesOnlyA: [...sitesA].filter((s) => !sitesB.has(s)),
    sitesOnlyB: [...sitesB].filter((s) => !sitesA.has(s)),
  }
}
