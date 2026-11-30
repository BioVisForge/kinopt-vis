import { describe, expect, it } from 'vitest'
import { LoadedBundle } from '../../src/lib/model/bundle'
import { loadResim } from '../../src/lib/resim/load'
import { runWhatIf, encodeScenario, decodeScenario, fitOf } from '../../src/lib/resim/whatif'
import { num, str } from '../../src/lib/transforms/table'
import { zipSource } from './helpers'

async function setup(fx = 'synthetic') {
  const b = await LoadedBundle.open(zipSource(fx))
  const r = await loadResim(b)
  const obs = await b.table('observed')
  const observed = new Map<string, Float64Array>()
  const E = str(obs, 'entity'), S = str(obs, 'site'), T = num(obs, 'time'), V = num(obs, 'value')
  for (let i = 0; i < obs.rows; i++) {
    const k = `${E[i]}\u0000${S[i] ?? ''}`
    const y = observed.get(k) ?? observed.set(k, new Float64Array(r.input.time.length).fill(NaN)).get(k)!
    y[r.input.time.indexOf(T[i])] = V[i]
  }
  return { b, r, observed }
}

describe('what-if', () => {
  it("knocking out one edge reproduces KinOpt's knockouts row (ΔAUC, baseline − knockout)", async () => {
    const { b, r, observed } = await setup()
    const ko = await b.table('knockouts')
    for (let i = 0; i < ko.rows; i++) {
      const p = str(ko, 'protein')[i]!, s = str(ko, 'psite')[i] ?? '', k = str(ko, 'kinase')[i]!
      const w = runWhatIf(r.input, r.transform, [{ op: 'alpha', protein: p, psite: s, kinase: k, value: 0, renormalize: true }], 'none', observed, new Map())
      const site = w.sites.find((x) => x.protein === p && x.psite === s)!
      expect(Math.abs(site.deltaAuc - num(ko, 'delta_auc_abs')[i])).toBeLessThan(1e-12)
    }
  })
  it('no edits: nothing changes and the fit equals the workbook (SSE, R²)', async () => {
    const { b, r, observed } = await setup()
    const w = runWhatIf(r.input, r.transform, [], null, observed, new Map())
    expect(w.sites.every((s) => s.deltaAuc === 0)).toBe(true)
    expect(w.violations).toEqual([])
    const m = await b.table('metrics')
    const names = str(m, 'metric'), vals = num(m, 'value')
    expect(w.fit!.baseline.sse).toBeCloseTo(vals[names.indexOf('SSE')], 9)
    expect(w.fit!.baseline.r2).toBeCloseTo(vals[names.indexOf('R-squared')], 9)
    expect(fitOf(w.modified, r.transform, observed)!.sse).toBe(w.fit!.baseline.sse)
  })
  it('flags constraint violations of an edit without renormalisation', async () => {
    const { r, observed } = await setup()
    const e = r.input.edges.find((x) => x.protein === 'SUB1')!
    const w = runWhatIf(r.input, r.transform, [{ op: 'alpha', protein: e.protein, psite: e.psite, kinase: e.kinase, value: 0.9, renormalize: false }], null, observed, new Map())
    expect(w.violations.join()).toMatch(/Σα of SUB1/)
  })
  it('scenario round-trips through the URL', () => {
    const s = { edits: [{ op: 'knockout_kinase' as const, kinase: 'ZK' }], transform: 'clip' as const }
    expect(decodeScenario(encodeScenario(s))).toEqual(s)
    expect(decodeScenario('not-base64')).toBeNull()
  })
})
