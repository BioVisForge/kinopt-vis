<script lang="ts">
  /**
   * What-if (audit B17): edit α / β, knock out an edge or a kinase, inhibit a kinase, load another start, change the
   * transform; the KinOpt model is recomputed in the browser (src/lib/resim, parity-tested against KinOpt) and compared
   * with the baseline, differences shaded. Control layout from phoskintime-vis src/lib/ui/WhatIf.svelte (see NOTICE);
   * computation in the browser instead of an engine.
   */
  import { downloadHeader } from '../derive/notes'
  import { Plot, Line, Dot, DifferenceY, BarX, RuleX } from '../plot'
  import { app } from './state.svelte'
  import { canResim, loadResim, type ResimBundle } from '../resim/load'
  import { runWhatIf, encodeScenario, decodeScenario, type WhatIfResult } from '../resim/whatif'
  import type { Edit } from '../resim/scenario'
  import type { Transform } from '../resim/engine'
  import { startParams, type StartParam } from '../derive/starts'
  import { fmt, siteKey, symlogTicks } from '../panels/common'
  import { num, str, toCsv } from '../transforms/table'
  import { download } from '../export/figure'

  const b = $derived(app.active)
  /** Labels only: the model and the edits (also those in the URL) use the ids. */
  const siteLabel = (p: string, s: string | null) => b?.names.site(p, s) ?? ''
  const name = (k: string) => b?.names.protein(k) ?? k
  let res = $state.raw<ResimBundle | null>(null)
  let observed = $state.raw<Map<string, Float64Array>>(new Map())
  let bounds = $state.raw<Map<string, [number, number]>>(new Map())
  let starts = $state.raw<StartParam[]>([])
  let checkErr = $state<number | null>(null)
  let edits = $state<Edit[]>([])
  let transform = $state<Transform | null>(null)
  // new edit form
  let kind = $state<'edge-ko' | 'kinase-ko' | 'alpha' | 'beta' | 'inhibit' | 'start'>('kinase-ko')
  let value = $state(0.5)
  let renorm = $state(true)
  let factor = $state(0.5)
  let betaComp = $state('')
  let startNo = $state(0)

  $effect(() => {
    const bb = b
    res = null
    if (!bb || !canResim(bb)) return
    // a scenario in the URL (#/whatif?wi=…) is restored once
    const wi = app.route.params.wi
    const s = wi ? decodeScenario(wi) : null
    edits = s?.edits ?? []
    transform = s?.transform ?? null
    Promise.all([loadResim(bb), bb.table('observed'), bb.table('regulator_weights'), bb.hasTable('multistart_parameters') ? startParams(bb) : Promise.resolve([]), bb.table('estimated')]).then(([r, obs, rw, sp, est]) => {
      const o = new Map<string, Float64Array>()
      const E = str(obs, 'entity'), S = str(obs, 'site'), T = num(obs, 'time'), V = num(obs, 'value')
      for (let i = 0; i < obs.rows; i++) {
        const k = `${E[i]}\u0000${S[i] ?? ''}`
        const y = o.get(k) ?? o.set(k, new Float64Array(r.input.time.length).fill(NaN)).get(k)!
        y[r.input.time.indexOf(T[i])] = V[i]
      }
      const bd = new Map<string, [number, number]>()
      for (let i = 0; i < rw.rows; i++) bd.set(`${str(rw, 'kinase')[i]}\u0000${str(rw, 'component')[i] ?? ''}`, [num(rw, 'lower')[i], num(rw, 'upper')[i]])
      // the engine against the bundle's Estimated, live
      let err = 0
      const EE = str(est, 'entity'), ES = str(est, 'site'), ET = num(est, 'time'), EV = num(est, 'value')
      for (let i = 0; i < est.rows; i++) {
        const t = r.model.targets[r.model.targetIndex.get(`${EE[i]}\u0000${ES[i] ?? ''}`)!]
        if (!t || !Number.isFinite(EV[i])) continue
        err = Math.max(err, Math.abs(r.model.prediction(t, r.transform)[r.model.time.indexOf(ET[i])] - EV[i]))
      }
      checkErr = err
      observed = o
      bounds = bd
      starts = sp
      res = r
    })
  })
  const result = $derived<WhatIfResult | null>(res ? runWhatIf(res.input, res.transform, edits, transform, observed, bounds) : null)
  const kinases = $derived(res ? [...new Set(res.input.betas.map((x) => x.kinase))].sort() : [])
  const sel = $derived(res ? (res.model.targets.find((t) => siteKey(t.protein, t.psite || null) === app.ctx.site) ?? res.model.targets[0]) : null)
  const kinase = $derived(app.ctx.kinase && kinases.includes(app.ctx.kinase) ? app.ctx.kinase : kinases[0])
  const comps = $derived(res ? res.input.betas.filter((x) => x.kinase === kinase).map((x) => x.component) : [])
  const startIds = $derived([...new Set(starts.map((s) => s.start))])
  $effect(() => {
    // keep the scenario in the URL so it can be shared
    if (!b || app.route.section !== 'whatif') return
    const wi = edits.length || transform ? encodeScenario({ edits: $state.snapshot(edits), transform }) : ''
    const h = `#/whatif${wi ? `?wi=${wi}` : ''}`
    if (location.hash !== h) try { history.replaceState(null, '', h) } catch { /* file:// in Chromium */ }
  })
  function add() {
    if (!sel || !kinase) return
    const site = { protein: sel.protein, psite: sel.psite }
    let e: Edit | null = null
    if (kind === 'edge-ko') {
      if (!sel.kinases.includes(kinase)) return void (app.toast = `${name(kinase)} has no edge to ${siteLabel(sel.protein, sel.psite || null)}`)
      e = { op: 'alpha', ...site, kinase, value: 0, renormalize: true }
    } else if (kind === 'kinase-ko') e = { op: 'knockout_kinase', kinase }
    else if (kind === 'alpha') {
      if (!sel.kinases.includes(kinase)) return void (app.toast = `${name(kinase)} has no edge to ${siteLabel(sel.protein, sel.psite || null)}`)
      e = { op: 'alpha', ...site, kinase, value, renormalize: renorm }
    } else if (kind === 'beta') e = { op: 'beta', kinase, component: betaComp || comps[0] || '', value, renormalize: renorm }
    else if (kind === 'inhibit') e = { op: 'inhibit', kinase, factor }
    else if (kind === 'start') {
      const pp = starts.filter((x) => x.start === startNo)
      e = { op: 'start', start: startNo, alpha: pp.filter((x) => x.parameter === 'alpha').map((x) => ({ protein: x.protein!, psite: x.psite ?? '', kinase: x.kinase, value: x.value })), beta: pp.filter((x) => x.parameter === 'beta').map((x) => ({ kinase: x.kinase, component: x.component ?? '', value: x.value })) }
    }
    if (e) edits = [...edits, e]
  }
  const describe = (e: Edit) =>
    e.op === 'alpha' ? (e.value === 0 && e.renormalize ? `knock out ${name(e.kinase)} → ${siteLabel(e.protein, e.psite || null)}` : `α ${siteLabel(e.protein, e.psite || null)} ← ${name(e.kinase)} = ${e.value}${e.renormalize ? ' (others renormalised)' : ''}`)
    : e.op === 'beta' ? `β ${name(e.kinase)} ${e.component || '(protein)'} = ${e.value}${e.renormalize ? ' (others renormalised)' : ''}`
    : e.op === 'knockout_kinase' ? `knock out ${name(e.kinase)} everywhere`
    : e.op === 'inhibit' ? `inhibit ${name(e.kinase)} × ${e.factor}` : `weights of start ${e.start ?? '?'}`
  const curve = $derived.by(() => {
    if (!result || !sel) return []
    const c = result.curves.get(`${sel.protein}\u0000${sel.psite}`)
    if (!c) return []
    return result.time.map((t, i) => ({ time: t, baseline: c.baseline[i], modified: c.modified[i] })).filter((r) => Number.isFinite(r.baseline) && Number.isFinite(r.modified))
  })
  const obsPts = $derived.by(() => {
    if (!result || !sel) return []
    const o = observed.get(`${sel.protein}\u0000${sel.psite}`)
    return o ? result.time.map((t, i) => ({ time: t, value: o[i] })).filter((r) => Number.isFinite(r.value)) : []
  })
  const dmax = $derived(Math.max(1e-9, ...(result?.sites ?? []).map((x) => Math.abs(x.deltaAuc)).filter(Number.isFinite)))
  const changed = $derived((result?.sites ?? []).map((s) => ({ ...s, site: siteLabel(s.protein, s.psite || null), dominantBefore: s.dominantBefore && name(s.dominantBefore), dominantAfter: s.dominantAfter && name(s.dominantAfter) })).sort((x, y) => Math.abs(y.deltaAuc) - Math.abs(x.deltaAuc)))
  function csv() {
    download('whatif.csv', new Blob([`# kinopt-vis what-if on ${b?.meta.bundleId}${b?.verified ? '' : ' (UNVERIFIED)'}\n# edits: ${edits.map(describe).join('; ') || 'none'}; transform ${result?.transform}\n# delta_auc_abs = baseline - modified of |AUC| (KinOpt's knockout sign)\n` + (b ? downloadHeader(b) : '') + toCsv((b?.names.withIds ?? ((r) => r)).call(b?.names, changed.map((s) => ({ site: s.site, baseline_auc_abs: s.baselineAuc, modified_auc_abs: s.modifiedAuc, delta_auc_abs: s.deltaAuc, delta_peak_abs: s.deltaPeak, dominant_before: s.dominantBefore, dominant_after: s.dominantAfter, sum_alpha: s.sumAlpha }))))], { type: 'text/csv' }))
  }
</script>

<section class="wi" aria-labelledby="wi-title">
  <h1 id="wi-title">What-if</h1>
  {#if !b}<p>Open a bundle.</p>
  {:else if !canResim(b)}
    <p class="err" data-testid="whatif-unavailable">This bundle has no resim/ files ({b.missingReason('resim') ?? 'not listed in the manifest'}), so the model cannot be recomputed.</p>
  {:else if !res || !result}<p>Loading the model…</p>
  {:else}
    <p class="lede">The KinOpt model y_i(t) = transform(Σ_k α_ik Σ_j β_kj X_kj(t)) recomputed in this tab from resim/ (no network). Baseline check: the recomputed prediction differs from the bundle’s Estimated by at most <b data-testid="whatif-check">{fmt(checkErr ?? NaN, 2)}</b>.</p>
    <div class="controls" role="group" aria-label="Add an edit">
      <label>Edit <select bind:value={kind} data-testid="whatif-kind">
        <option value="kinase-ko">knock out a kinase everywhere</option>
        <option value="edge-ko">knock out the kinase’s edge to the site</option>
        <option value="alpha">set α of the edge</option>
        <option value="beta">set β of a component</option>
        <option value="inhibit">inhibit the kinase’s activity</option>
        {#if startIds.length}<option value="start">use another start’s weights</option>{/if}
      </select></label>
      <span class="ctx">site <b>{sel ? siteLabel(sel.protein, sel.psite || null) : '—'}</b>, kinase <b>{name(kinase)}</b> (context bar)</span>
      {#if kind === 'alpha' || kind === 'beta'}<label>value <input type="number" step="0.05" bind:value={value} style="width:6em" /></label><label><input type="checkbox" bind:checked={renorm} /> renormalise the others (Σ = 1)</label>{/if}
      {#if kind === 'beta'}<label>component <select bind:value={betaComp}>{#each comps as c}<option value={c}>{c || '(protein)'}</option>{/each}</select></label>{/if}
      {#if kind === 'inhibit'}<label>factor <input type="number" min="0" max="1" step="0.1" bind:value={factor} style="width:5em" /></label>{/if}
      {#if kind === 'start'}<label>start <select bind:value={startNo}>{#each startIds as s}<option value={s}>{s}</option>{/each}</select></label>{/if}
      <button class="primary" onclick={add} data-testid="whatif-add">Add</button>
      <label>Transform <select value={transform ?? ''} onchange={(e) => (transform = (e.currentTarget.value || null) as Transform | null)} data-testid="whatif-transform"><option value="">run’s ({res.transform})</option><option value="none">none</option><option value="clip">clip</option><option value="softplus">softplus</option></select></label>
    </div>
    <ol class="edits" data-testid="whatif-edits">
      {#each edits as e, i}<li>{describe(e)} <button class="ghost" aria-label={`Remove edit ${i + 1}`} onclick={() => (edits = edits.filter((_, j) => j !== i))}>×</button></li>{/each}
      {#if !edits.length}<li class="dim">No edits: the scenario equals the run.</li>{/if}
    </ol>
    <p><button onclick={() => ((edits = []), (transform = null))} disabled={!edits.length && !transform}>Reset</button> <button onclick={csv} data-testid="whatif-csv">Changes (CSV)</button></p>
    {#if result.violations.length}<div class="warn" data-testid="whatif-violations"><b>Outside KinOpt’s constraints</b> (the fit never produces these weights):<ul>{#each result.violations.slice(0, 8) as v}<li>{b.names.text(v)}</li>{/each}</ul></div>{/if}
    {#if result.fit}
      <table class="tbl" data-testid="whatif-fit"><thead><tr><th></th><th scope="col">SSE</th><th scope="col">RMSE</th><th scope="col">R² (pooled, as KinOpt)</th></tr></thead>
        <tbody><tr><th scope="row">baseline</th><td>{fmt(result.fit.baseline.sse, 5)}</td><td>{fmt(result.fit.baseline.rmse, 4)}</td><td>{fmt(result.fit.baseline.r2, 4)}</td></tr>
        <tr><th scope="row">scenario</th><td>{fmt(result.fit.modified.sse, 5)}</td><td>{fmt(result.fit.modified.rmse, 4)}</td><td>{fmt(result.fit.modified.r2, 4)}</td></tr></tbody></table>
    {/if}
    <div class="two">
      <div data-figure="whatif-site">
        <h3>{sel ? siteLabel(sel.protein, sel.psite || null) : ''}: baseline vs scenario</h3>
        <Plot height={260} grid x={{ type: 'symlog', ticks: symlogTicks(Math.max(1, ...result.time)), label: 'Time (min), symlog' }} y={{ label: 'Prediction' }} color={{ scheme: { baseline: '#0072B2', scenario: '#D55E00', observed: '#1d2330' }, legend: true }}>
          <DifferenceY data={curve} x="time" y1="baseline" y2="modified" positiveFill="#D55E00" negativeFill="#0072B2" fillOpacity={0.2} />
          <Line data={curve.map((r) => ({ time: r.time, v: r.baseline, s: 'baseline' }))} x="time" y="v" stroke="s" strokeWidth={2} />
          <Line data={curve.map((r) => ({ time: r.time, v: r.modified, s: 'scenario' }))} x="time" y="v" stroke="s" strokeWidth={2} strokeDasharray="5 3" />
          <Dot data={obsPts.map((o) => ({ ...o, s: 'observed' }))} x="time" y="value" fill="s" symbol="square" r={3} />
        </Plot>
      </div>
      <div data-figure="whatif-sites">
        <h3>Change of |AUC| per site (baseline − scenario)</h3>
        <Plot height={Math.max(160, 20 * changed.length + 60)} grid x={{ label: 'ΔAUC (positive: the scenario lowers the site)', domain: [-dmax, dmax] }} y={{ type: 'band', label: '', domain: changed.map((c) => c.site) }}>
          <BarX data={changed} x="deltaAuc" y="site" fill={(d: any) => (d.deltaAuc >= 0 ? '#009E73' : '#D55E00')} />
          <RuleX data={[0]} stroke="var(--kov-ink)" />
        </Plot>
      </div>
    </div>
    <table class="tbl" data-testid="whatif-table"><thead><tr><th scope="col">site</th><th scope="col">ΔAUC</th><th scope="col">Δpeak</th><th scope="col">dominant before → after</th><th scope="col">Σα</th></tr></thead>
      <tbody>{#each changed as c}<tr class:moved={c.dominantBefore !== c.dominantAfter}><th scope="row">{c.site}</th><td>{fmt(c.deltaAuc, 4)}</td><td>{fmt(c.deltaPeak, 4)}</td><td>{c.dominantBefore ?? 'none'} → {c.dominantAfter ?? 'none (no contribution)'}</td><td>{fmt(c.sumAlpha, 6)}</td></tr>{/each}</tbody>
    </table>
    <p class="dim">ΔAUC uses KinOpt’s knockout sign (baseline − scenario of |AUC| over normalised time); with transform “none” a single-edge knockout equals the bundle’s knockouts row (unit-tested). Not offered: refitting, the weighted objective (its weights are not in the bundle), editing input series.</p>
  {/if}
</section>

<style>
  .wi h1 { font-size: 1.35rem; margin: 0 0 6px; }
  .lede, .dim { color: var(--kov-ink-2); font-size: var(--kov-text-sm); }
  .controls { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; background: var(--kov-surface); border: 1px solid var(--kov-border); border-radius: var(--kov-radius); padding: 8px 12px; font-size: var(--kov-text-sm); }
  .ctx { color: var(--kov-ink-2); }
  .edits { font-size: var(--kov-text-sm); }
  .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  h3 { font-size: var(--kov-text-sm); margin: 8px 0 2px; }
  .tbl { border-collapse: collapse; font-size: var(--kov-text-sm); margin: 6px 0; background: var(--kov-surface); }
  .tbl th, .tbl td { padding: 3px 10px; border-bottom: 1px solid var(--kov-border); text-align: left; }
  tr.moved { background: var(--kov-warn-bg); }
  .warn { background: var(--kov-warn-bg); color: var(--kov-warn-ink); padding: 6px 10px; border-radius: 6px; font-size: var(--kov-text-sm); }
  .err { color: var(--kov-bad-ink); }
</style>
