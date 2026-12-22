<script lang="ts">
  /** Target reconstruction and contributions of the selected site (former app drilldown; audit A12). */
  import { untrack } from 'svelte'
  import { Plot, Line, Dot, RuleY } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import { siteKey, symlogTicks } from '../common'
  import { applyTransform, type Transform } from '../../resim/engine'
  import { app } from '../../ui/state.svelte'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let tabs = $state.raw<{ co: Table; el: Table; obs: Table } | null>(null)
  let topk = $state(ps.get('topk', 8))
  $effect(() => ps.set('topk', topk))
  $effect(() => {
    Promise.all([bundle.table('contributions'), bundle.table('edge_load'), bundle.table('observed')]).then(([co, el, obs]) => (tabs = { co, el, obs }))
  })
  const key = $derived(app.ctx.site ?? '')
  const ranks = $derived.by(() => {
    const m = new Map<string, number>()
    if (!tabs) return m
    const { el } = tabs
    const P = str(el, 'protein'), S = str(el, 'psite'), K = str(el, 'kinase'), R = num(el, 'rank_in_target')
    for (let i = 0; i < el.rows; i++) if (siteKey(P[i]!, S[i]) === key) m.set(K[i]!, R[i])
    return m
  })
  const contrib = $derived.by(() => {
    if (!tabs) return []
    const { co } = tabs
    const P = str(co, 'protein'), S = str(co, 'psite'), K = str(co, 'kinase'), T = num(co, 'time'), C = num(co, 'contribution')
    const out: { kinase: string; time: number; value: number | null; rank: number }[] = []
    for (let i = 0; i < co.rows; i++) if (siteKey(P[i]!, S[i]) === key) out.push({ kinase: bundle.names.protein(K[i]!), time: T[i], value: Number.isFinite(C[i]) ? C[i] : null, rank: ranks.get(K[i]!) ?? NaN })
    return out.sort((a, b) => (a.kinase < b.kinase ? -1 : a.kinase > b.kinase ? 1 : a.time - b.time))
  })
  const transform = $derived((bundle.meta.modelVariant ?? 'none') as Transform)
  // Σ_k contributions (missing skipped) with the run's transform: reproduces Estimated (KinOpt's reconstruction)
  const sum = $derived.by(() => {
    const times = [...new Set(contrib.map((c) => c.time))].sort((a, b) => a - b)
    const raw = Float64Array.from(times, (t) => {
      const v = contrib.filter((c) => c.time === t && c.value !== null)
      return v.length ? v.reduce((s, c) => s + c.value!, 0) : NaN
    })
    const y = applyTransform(raw, transform)
    return times.map((t, i) => ({ time: t, value: Number.isFinite(y[i]) ? y[i] : null, series: 'predicted (sum)' }))
  })
  const observed = $derived.by(() => {
    if (!tabs) return []
    const { obs } = tabs
    const E = str(obs, 'entity'), S = str(obs, 'site'), T = num(obs, 'time'), V = num(obs, 'value')
    const out: { time: number; value: number; series: string }[] = []
    for (let i = 0; i < obs.rows; i++) if (siteKey(E[i]!, S[i]) === key && Number.isFinite(V[i])) out.push({ time: T[i], value: V[i], series: 'observed' })
    return out
  })
  const shown = $derived(contrib.filter((c) => c.rank <= topk && c.value !== null).map((c) => ({ ...c, series: `${c.kinase} (rank ${c.rank})` })))
  const tmax = $derived(Math.max(1, ...sum.map((r) => r.time)))
  $effect(() => {
    report.rows = [...observed.map((o) => ({ series: 'observed', kinase: null, time: o.time, value: o.value })), ...sum.map((s) => ({ series: 'predicted (sum)', kinase: null, time: s.time, value: s.value })), ...contrib.map((c) => ({ series: 'contribution', kinase: c.kinase, time: c.time, value: c.value }))]
    report.notes = [`Observed, predicted (Σ_k contributions with the run’s transform “${transform}”, which reproduces Estimated) and the contributions α_ik a_k(t) of the kinases ranked ≤ ${topk} by edge load. Choose the site in the context bar.`]
  })
</script>

{#if !tabs}<Loading />{:else}
  <label>Contributions of the top <input type="number" min="1" max="50" bind:value={topk} style="width:4em" /> kinases (edge load)</label>
  <Plot zoom height={300} grid x={{ type: 'symlog', ticks: symlogTicks(tmax), label: 'Time (min), symlog' }} y={{ label: 'Level / contribution' }} color={{ legend: true }}>
    <RuleY data={[0]} stroke="var(--kov-ink-2)" />
    <Line data={shown} x="time" y="value" z="series" stroke="series" strokeWidth={1.2} strokeDasharray="3 2" />
    <Line data={sum.filter((s) => s.value !== null)} x="time" y="value" stroke="var(--kov-ink)" strokeWidth={2.2} />
    <Dot data={observed} x="time" y="value" fill="var(--kov-ink)" symbol="square" r={3} />
  </Plot>
  <p class="legend">black line: predicted (sum) · black squares: observed · dashed: contributions</p>
{/if}
<style>.legend { font-size: 0.75rem; color: var(--kov-ink-2); margin: 0; }</style>
