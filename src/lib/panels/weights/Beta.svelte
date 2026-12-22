<script lang="ts">
  /** Signed β per kinase component within its [lower, upper] bounds; protein row vs sites (audit C14, B5). */
  import { untrack } from 'svelte'
  import { Plot, Dot, RuleY, RuleX, BarX } from '../../plot'
  import type { PanelProps } from '../types'
  import { betaRows, type BetaRow } from './load'
  import { app } from '../../ui/state.svelte'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let rows = $state.raw<BetaRow[] | null>(null)
  let scope = $state(ps.get<'all' | 'kinase'>('scope', 'all'))
  $effect(() => ps.set('scope', scope))
  $effect(() => {
    betaRows(bundle).then((r) => (rows = r))
  })
  const tol = 1e-9
  const data = $derived(
    (rows ?? [])
      .filter((r) => scope === 'all' || r.kinaseId === app.ctx.kinase || (!app.ctx.kinase && r.kinaseId === rows?.[0]?.kinaseId))
      .map((r) => ({ ...r, label: `${r.kinase} · ${r.component}`, status: !Number.isFinite(r.beta) ? 'missing' : r.beta <= r.lower + tol || r.beta >= r.upper - tol ? 'at a bound' : r.beta < 0 ? 'negative' : 'positive' })),
  )
  // share of Σ|β| carried by the kinase's protein row (vs its sites)
  const shares = $derived.by(() => {
    const by = new Map<string, { prot: number; all: number }>()
    for (const r of rows ?? []) {
      if (!Number.isFinite(r.beta)) continue
      const s = by.get(r.kinase) ?? by.set(r.kinase, { prot: 0, all: 0 }).get(r.kinase)!
      s.all += Math.abs(r.beta)
      if (r.isProtein) s.prot += Math.abs(r.beta)
    }
    return [...by.entries()].map(([kinase, s]) => [
      { kinase, part: 'protein row', share: s.all ? s.prot / s.all : 0 },
      { kinase, part: 'sites', share: s.all ? 1 - s.prot / s.all : 0 },
    ]).flat()
  })
  $effect(() => {
    report.rows = (rows ?? []).map((r) => ({ kinase: r.kinase, component: r.component, beta: r.beta, lower: r.lower, upper: r.upper }))
    const neg = (rows ?? []).filter((r) => r.beta < 0).length
    report.notes = [`β per component with its bounds (grey rule); Σβ = 1 per kinase. ${neg} negative β ${bundle.meta.betaSign ? '(the component counts against the activity: a fitted coefficient, not evidence of inhibition)' : '(a site that lowers the activity)'}. Right: share of Σ|β| carried by the protein row vs the sites.`]
  })
</script>

{#if !rows}<Loading />{:else}
  <label>Show <select bind:value={scope}><option value="all">all kinases</option><option value="kinase">the selected kinase</option></select></label>
  <div class="two">
    <Plot height={Math.max(140, 20 * data.length + 60)} grid x={{ label: 'β (grey: [lower, upper])' }} y={{ type: 'band', label: '', domain: data.map((r) => r.label) }} color={{ scheme: { positive: '#0072B2', negative: '#E69F00', 'at a bound': '#D55E00', missing: '#999999' }, legend: true }}>
      <RuleY data={data} y="label" x1="lower" x2="upper" stroke="#cccccc" strokeWidth={3} />
      <RuleX data={[0]} stroke="var(--kov-ink-2)" />
      <Dot data={data.filter((r) => Number.isFinite(r.beta))} x="beta" y="label" fill="status" r={5} symbol={(r: any) => (r.isProtein ? 'square' : 'circle')} />
    </Plot>
    <Plot height={Math.max(140, 22 * (shares.length / 2) + 60)} grid x={{ label: 'Share of Σ|β|', domain: [0, 1] }} y={{ type: 'band', label: '', domain: [...new Set(shares.map((s) => s.kinase))] }} color={{ scheme: { 'protein row': '#009E73', sites: '#56B4E9' }, legend: true }}>
      <BarX data={shares} x="share" y="kinase" fill="part" />
    </Plot>
  </div>
{/if}
<style>.two { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 8px; }</style>
