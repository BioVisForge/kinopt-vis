/**
 * Parity of the in-browser KinOpt model (src/lib/resim) with KinOpt itself:
 * 1. unchanged weights reproduce the bundle's own tables (written by KinOpt 0.11.0 and 0.12.0);
 * 2. every scenario of tests/reference/scenarios.json (edits, knockouts, starts, transforms) matches the results of
 *    KinOpt's kinopt.analysis functions on the same edits (tests/reference/compute_reference.py).
 * Tolerance |Δ| ≤ 1e-12 · max(1, |x|); names, ranks and nulls exactly.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { LoadedBundle } from '../../src/lib/model/bundle'
import { loadResim } from '../../src/lib/resim/load'
import { Model, knockouts, targetStats, edgeLoad, kinaseLoad, controlDag, type ModelInput, type Transform } from '../../src/lib/resim/engine'
import { applyEdits, type Edit } from '../../src/lib/resim/scenario'
import { num, str, bool } from '../../src/lib/transforms/table'
import { zipSource } from '../unit/helpers'

const TOL = 1e-12
const errors: Record<string, number> = {}
function close(what: string, a: number | null, b: number | null) {
  const x = a === null || Number.isNaN(a) ? null : a
  const y = b === null || Number.isNaN(b as number) ? null : b
  if (x === null || y === null) {
    expect(x, what).toBe(y)
    return
  }
  const err = Math.abs(x - y)
  errors[what.split(' ')[0]] = Math.max(errors[what.split(' ')[0]] ?? 0, err / Math.max(1, Math.abs(y)))
  expect(err, `${what}: ${x} vs ${y}`).toBeLessThanOrEqual(TOL * Math.max(1, Math.abs(y)))
}
const ps = (s: string | null) => s ?? ''

async function open(name: string) {
  const b = await LoadedBundle.open(zipSource(name))
  return { b, r: await loadResim(b) }
}

describe.each(['synthetic', 'synthetic-clip', 'synthetic-softplus', '1.1/example', '1.1/limits'])('engine reproduces the bundle tables of %s', (fx) => {
  it('estimated (run transform), kinase_activity, contributions', async () => {
    const { b, r } = await open(fx)
    expect(r.notes).toEqual([])
    const m = r.model
    const est = await b.table('estimated')
    const E = str(est, 'entity'), S = str(est, 'site'), T = num(est, 'time'), V = num(est, 'value')
    const preds = new Map(m.targets.map((t) => [`${t.protein}|${t.psite}`, m.prediction(t, r.transform)]))
    for (let i = 0; i < est.rows; i++) close(`estimated ${E[i]} ${S[i]} ${T[i]}`, preds.get(`${E[i]}|${ps(S[i])}`)![m.time.indexOf(T[i])], V[i])
    const ka = await b.table('kinase_activity')
    const K = str(ka, 'kinase'), KT = num(ka, 'time'), KV = num(ka, 'activity')
    for (let i = 0; i < ka.rows; i++) close(`activity ${K[i]} ${KT[i]}`, m.activity.get(K[i]!)![m.time.indexOf(KT[i])], KV[i])
    const co = await b.table('contributions')
    const CP = str(co, 'protein'), CS = str(co, 'psite'), CK = str(co, 'kinase'), CT = num(co, 'time'), CV = num(co, 'contribution')
    for (let i = 0; i < co.rows; i++) {
      const t = m.targets[m.targetIndex.get(`${CP[i]}\u0000${ps(CS[i])}`)!]
      close(`contribution ${CP[i]} ${CK[i]} ${CT[i]}`, m.contributions(t)[t.kinases.indexOf(CK[i]!)][m.time.indexOf(CT[i])], CV[i])
    }
  })
  it('knockouts (all magnitude and delta columns, rank), edge_load, kinase_load', async () => {
    const { b, r } = await open(fx)
    const ko = knockouts(r.model)
    const t = await b.table('knockouts')
    const P = str(t, 'protein'), S = str(t, 'psite'), K = str(t, 'kinase')
    expect(ko).toHaveLength(t.rows)
    const cols = ['baseline_auc_abs', 'baseline_peak_abs', 'knockout_auc_abs', 'knockout_peak_abs', 'delta_auc', 'delta_peak', 'delta_auc_abs', 'delta_peak_abs', 'ko_rank_site'] as const
    for (let i = 0; i < t.rows; i++) {
      const row = ko.find((x) => x.protein === P[i] && x.psite === ps(S[i]) && x.kinase === K[i])!
      for (const c of cols) close(`knockouts.${c} ${P[i]} ${S[i]} ${K[i]}`, row[c], num(t, c)[i])
      expect(bool(t, 'renormalize_alpha')[i]).toBe(true)
    }
    const el = await b.table('edge_load')
    const ours = edgeLoad(r.model)
    for (let i = 0; i < el.rows; i++) {
      const row = ours.find((x) => x.protein === str(el, 'protein')[i] && x.psite === ps(str(el, 'psite')[i]) && x.kinase === str(el, 'kinase')[i])!
      close(`edge_load ${row.kinase}`, row.edge_load_auc_abs, num(el, 'edge_load_auc_abs')[i])
      close(`edge_rank ${row.kinase}`, row.rank_in_target, num(el, 'rank_in_target')[i])
    }
    const kl = await b.table('kinase_load')
    const kl2 = kinaseLoad(r.model)
    for (let i = 0; i < kl.rows; i++) {
      const row = kl2.find((x) => x.kinase === str(kl, 'kinase')[i])!
      close(`kinase_load ${row.kinase}`, row.total_load_auc_abs, num(kl, 'total_load_auc_abs')[i])
      expect(row.n_targets).toBe(num(kl, 'n_targets')[i])
    }
  })
  it('target_dominance (every window) and target_fragility (transform none, as KinOpt writes them)', async () => {
    const { b, r } = await open(fx)
    const st = targetStats(r.model, 'none')
    const td = await b.table('target_dominance')
    for (let i = 0; i < td.rows; i++) {
      const s = st.find((x) => x.protein === str(td, 'protein')[i] && x.psite === ps(str(td, 'psite')[i]))!
      const w = str(td, 'window')[i] as 'overall' | 'early' | 'mid' | 'late'
      expect(s.dominant[w].kinase, `${s.protein} ${w}`).toBe(str(td, 'dominant_kinase')[i])
      close(`dominance ${s.protein} ${w}`, s.dominant[w].share, num(td, 'share')[i])
    }
    const tf = await b.table('target_fragility')
    for (let i = 0; i < tf.rows; i++) {
      const s = st.find((x) => x.protein === str(tf, 'protein')[i] && x.psite === ps(str(tf, 'psite')[i]))!
      close(`fragility ${s.protein}`, s.dominant.overall.share, num(tf, 'fragility')[i])
      expect(s.dominant.overall.kinase).toBe(str(tf, 'dominant_kinase')[i])
      close(`pred_auc_abs ${s.protein}`, s.pred_auc_abs, num(tf, 'pred_auc_abs')[i])
      close(`pred_peak_abs ${s.protein}`, s.pred_peak_abs, num(tf, 'pred_peak_abs')[i])
    }
  })
  it('control_dag: the bundled table (root EGFR; empty here) equals the recomputation', async () => {
    const { b, r } = await open(fx)
    const dag = await b.table('control_dag')
    const ko = knockouts(r.model)
    const roots = [...new Set(str(dag, 'source').filter((_, i) => str(dag, 'source_kind')[i] === 'protein'))]
    expect(controlDag(ko, roots[0] ?? 'EGFR')).toHaveLength(dag.rows)
  })
})

interface Ref {
  kinopt_version: string
  time: number[]
  scenarios: { id: string; edits: Edit[]; transform: Transform; prediction: any[]; activity: any[]; contributions: any[]; knockouts: any[]; dominance: any[]; fragility: any[]; edge_load: any[]; control_dag: Record<string, any[]> }[]
}
const refs = [['synthetic', 'scenarios.json', '0.11.0'], ['1.1/limits', 'scenarios-1.1.json', '0.12.0']].map(([fixture, file, version]) => ({ fixture, version, ref: JSON.parse(readFileSync(resolve(__dirname, '../reference', file), 'utf8')) as Ref }))

describe.each(refs)('scenarios match KinOpt $version (kinopt.analysis on the same edits of $fixture)', ({ fixture, version, ref }) => {
  it('reference was computed by the pinned kinopt', () => expect(ref.kinopt_version).toBe(version))
  it.each(ref.scenarios.map((s) => [s.id, s] as const))('%s', async (_id, sc) => {
    const { r } = await open(fixture)
    const input: ModelInput = applyEdits(r.input, sc.edits)
    const m = new Model(input)
    expect(m.time).toEqual(ref.time)
    const ti = (t: number) => m.time.indexOf(t)
    const tgt = (p: string, s: string | null) => m.targets[m.targetIndex.get(`${p}\u0000${ps(s)}`)!]
    for (const x of sc.prediction) close(`prediction ${sc.id} ${x.protein} ${x.psite} ${x.time}`, m.prediction(tgt(x.protein, x.psite), sc.transform)[ti(x.time)], x.value_reconstructed)
    for (const x of sc.activity) close(`activity ${sc.id} ${x.kinase} ${x.time}`, m.activity.get(x.kinase)![ti(x.time)], x.activity)
    for (const x of sc.contributions) {
      const t = tgt(x.protein, x.psite)
      close(`contribution ${sc.id} ${x.kinase}`, m.contributions(t)[t.kinases.indexOf(x.kinase)][ti(x.time)], x.contribution)
    }
    const ko = knockouts(m)
    expect(ko).toHaveLength(sc.knockouts.length)
    for (const x of sc.knockouts) {
      const row = ko.find((k) => k.protein === x.protein && k.psite === ps(x.psite) && k.kinase === x.kinase)!
      for (const c of ['baseline_auc_abs', 'knockout_auc_abs', 'delta_auc', 'delta_peak', 'delta_auc_abs', 'delta_peak_abs', 'ko_rank_site'] as const) close(`knockouts.${c} ${sc.id}`, row[c], x[c])
    }
    const st = targetStats(m, 'none')
    for (const x of sc.dominance) {
      const s = st.find((y) => y.protein === x.protein && y.psite === ps(x.psite))!
      expect(s.dominant[x.window as 'overall'].kinase, `${sc.id} ${x.protein} ${x.window}`).toBe(x.dominant_kinase)
      close(`dominance ${sc.id}`, s.dominant[x.window as 'overall'].share, x.share)
    }
    for (const x of sc.fragility) {
      const s = st.find((y) => y.protein === x.protein && y.psite === ps(x.psite))!
      close(`fragility ${sc.id}`, s.dominant.overall.share, x.fragility)
      close(`pred_auc_abs ${sc.id}`, s.pred_auc_abs, x.pred_auc_abs)
    }
    const el = edgeLoad(m)
    for (const x of sc.edge_load) {
      const row = el.find((y) => y.protein === x.protein && y.psite === ps(x.psite) && y.kinase === x.kinase)!
      close(`edge_load ${sc.id}`, row.edge_load_auc_abs, x.edge_load_auc_abs)
      close(`edge_rank ${sc.id}`, row.rank_in_target, x.rank_in_target)
    }
    for (const [p, rows] of Object.entries(sc.control_dag)) {
      const ours = controlDag(ko, p)
      expect(ours.map((e) => [e.source, e.target, e.sign]), `${sc.id} dag ${p}`).toEqual(rows.map((e) => [e.source, e.target, e.sign]))
      ours.forEach((e, i) => close(`dag ${sc.id} ${p}`, e.weight, rows[i].weight))
    }
  })
  it('reports the largest relative errors', () => {
    console.log('max relative error per quantity:', JSON.stringify(errors))
  })
})

import { knockoutMatrix } from '../../src/lib/resim/matrix'
describe.each(['synthetic', 'synthetic-clip', '1.1/limits'])('knockout_matrix port reproduces the bundle grid of %s', (fx) => {
  it('order, cells, nulls and selection', async () => {
    const { b } = await open(fx)
    const ko = await b.table('knockouts')
    const rowsKo = Array.from({ length: ko.rows }, (_, i) => ({ protein: str(ko, 'protein')[i]!, psite: str(ko, 'psite')[i], kinase: str(ko, 'kinase')[i]!, effect: num(ko, 'delta_auc_abs')[i] }))
    const ours = knockoutMatrix(rowsKo)
    const t = await b.table('knockout_matrix')
    expect(ours).toHaveLength(t.rows)
    for (let i = 0; i < t.rows; i++) {
      const row = ours.find((c) => c.kinase === str(t, 'kinase')[i] && c.protein === str(t, 'protein')[i] && c.psite === str(t, 'psite')[i])!
      expect([row.kinase_order, row.target_order, row.selected]).toEqual([num(t, 'kinase_order')[i], num(t, 'target_order')[i], bool(t, 'selected')[i]])
      close(`matrix ${row.kinase} ${row.protein}`, row.effect, num(t, 'effect')[i])
    }
  })
})

import { startParams } from '../../src/lib/derive/starts'
describe.each(['synthetic', 'synthetic-clip', '1.1/limits'])('per-start recomputation (%s)', (fx) => {
  it("the selected start's parameters are the bundle's α and β, so its dominance is target_dominance", async () => {
    const { b, r } = await open(fx)
    const p = (await startParams(b)).filter((x) => x.start === b.meta.selectedStart)
    const input = applyEdits(r.input, [{ op: 'start', alpha: p.filter((x) => x.parameter === 'alpha').map((x) => ({ protein: x.protein!, psite: x.psite ?? '', kinase: x.kinase, value: x.value })), beta: p.filter((x) => x.parameter === 'beta').map((x) => ({ kinase: x.kinase, component: x.component ?? '', value: x.value })) }])
    input.edges.forEach((e, i) => close(`start alpha ${e.kinase}`, e.alpha, r.input.edges[i].alpha))
    input.betas.forEach((e, i) => close(`start beta ${e.kinase}`, e.beta, r.input.betas[i].beta))
    const td = await b.table('target_dominance')
    const st = targetStats(new Model(input), 'none')
    for (let i = 0; i < td.rows; i++) {
      if (str(td, 'window')[i] !== 'overall') continue
      const s = st.find((x) => x.protein === str(td, 'protein')[i] && x.psite === ps(str(td, 'psite')[i]))!
      expect(s.dominant.overall.kinase).toBe(str(td, 'dominant_kinase')[i])
      close('start dominance', s.dominant.overall.share, num(td, 'share')[i])
    }
  })
})
