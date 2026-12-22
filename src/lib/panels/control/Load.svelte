<script lang="ts">
  /** Kinase control load: top-25 bar (A1/S1), breadth vs load (A2/S2), constraint pressure vs load (A3/S3). */
  import { untrack } from 'svelte'
  import { Plot, BarX, Dot, Text } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import { SEL } from '../common'
  import { app } from '../../ui/state.svelte'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report, view }: PanelProps & { view: 'bar' | 'breadth' | 'pressure' } = $props()
  const ps = usePanelState(untrack(() => bundle))
  let t = $state.raw<Table | null>(null)
  let threshold = $state(ps.get('threshold', 1.0))
  $effect(() => ps.set('threshold', threshold))
  $effect(() => {
    bundle.table('kinase_load').then((x) => (t = x))
  })
  const rows = $derived.by(() => {
    if (!t) return []
    const K = str(t, 'kinase'), N = num(t, 'n_targets'), L = num(t, 'total_load_auc_abs'), F = num(t, 'frac_beta_at_bound')
    return Array.from({ length: t.rows }, (_, i) => ({ kinase: bundle.names.protein(K[i]!), n: N[i], load: Number.isFinite(L[i]) ? L[i] : null, frac: Number.isFinite(F[i]) ? F[i] : null, sel: K[i] === app.ctx.kinase ? 'selected' : 'other' }))
  })
  const top = $derived(rows.filter((r) => r.load !== null).sort((a, b) => b.load! - a.load!).slice(0, 25))
  $effect(() => {
    report.rows = rows.map((r) => ({ kinase: r.kinase, n_targets: r.n, total_load_auc_abs: r.load, frac_beta_at_bound: r.frac }))
    report.notes = [
      view === 'bar' ? 'Total routed activity: Σ over the kinase’s targets of AUC(|α_ik a_k(t)|), top 25.' : view === 'breadth' ? `Number of targets against total load; kinases above the threshold ${threshold} are labelled (the former app’s default 1.0).` : 'Fraction of the kinase’s β at a bound against its total load: hubs driven by bound-limited β.',
    ]
  })
</script>

{#if !t}<Loading />{:else if view === 'bar'}
  <Plot height={Math.max(140, 20 * top.length + 60)} grid x={{ label: 'Total routed activity (|AUC|)' }} y={{ type: 'band', label: '', domain: top.map((r) => r.kinase) }} color={{ scheme: { selected: SEL.selected, other: SEL.other } }}>
    <BarX data={top} x="load" y="kinase" fill="sel" />
  </Plot>
{:else if view === 'breadth'}
  <label>Label kinases with load above <input type="number" step="0.1" bind:value={threshold} style="width:5em" /></label>
  <Plot zoom height={300} grid inset={10} x={{ label: 'Number of targets' }} y={{ label: 'Total routed activity (|AUC|)' }} color={{ scheme: { selected: SEL.selected, other: SEL.other } }}>
    <Dot data={rows.filter((r) => r.load !== null)} x="n" y="load" fill="sel" r={5} />
    <Text data={rows.filter((r) => r.load !== null && r.load > threshold)} x="n" y="load" text="kinase" dy={-9} fontSize={10} />
  </Plot>
{:else}
  <Plot zoom height={300} grid inset={10} x={{ label: 'Fraction of β at a bound' }} y={{ label: 'Total routed activity (|AUC|)' }} color={{ scheme: { selected: SEL.selected, other: SEL.other } }}>
    <Dot data={rows.filter((r) => r.load !== null && r.frac !== null)} x="frac" y="load" fill="sel" r={5} />
    <Text data={rows.filter((r) => r.load !== null && r.frac !== null)} x="frac" y="load" text="kinase" dy={-9} fontSize={10} />
  </Plot>
{/if}
