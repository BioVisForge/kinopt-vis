<script lang="ts">
  /** β components at the lower or upper bound per kinase (bound_pressure). */
  import { Plot, BarX } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let t = $state.raw<Table | null>(null)
  $effect(() => {
    bundle.table('bound_pressure').then((x) => (t = x))
  })
  const rows = $derived.by(() => {
    if (!t) return []
    const K = str(t, 'kinase'), N = num(t, 'n_beta_sites'), L = num(t, 'n_beta_at_lower'), U = num(t, 'n_beta_at_upper'), F = num(t, 'frac_beta_at_bound')
    return Array.from({ length: t.rows }, (_, i) => ({ kinase: bundle.names.protein(K[i]!), n: N[i], lower: L[i], upper: U[i], inside: N[i] - L[i] - U[i], frac: F[i] })).sort((a, b) => b.frac - a.frac || b.n - a.n)
  })
  const stacked = $derived(rows.flatMap((r) => [{ kinase: r.kinase, part: 'at lower bound', n: r.lower }, { kinase: r.kinase, part: 'at upper bound', n: r.upper }, { kinase: r.kinase, part: 'inside', n: r.inside }]))
  $effect(() => {
    report.rows = rows.map((r) => ({ kinase: r.kinase, n_beta_sites: r.n, n_beta_at_lower: r.lower, n_beta_at_upper: r.upper, frac_beta_at_bound: Number.isFinite(r.frac) ? r.frac : null }))
    report.notes = ['β components of each kinase at the lower bound, at the upper bound or inside, most constrained kinase first. Many components at a bound suggest the bounds, not the data, shape the activity.']
  })
</script>

{#if !t}<Loading />{:else}
  <Plot height={Math.max(140, 20 * rows.length + 60)} grid x={{ label: 'β components' }} y={{ type: 'band', label: '', domain: rows.map((r) => r.kinase) }} color={{ scheme: { 'at lower bound': '#D55E00', 'at upper bound': '#E69F00', inside: '#56B4E9' }, legend: true }}>
    <BarX data={stacked} x="n" y="kinase" fill="part" />
  </Plot>
{/if}
