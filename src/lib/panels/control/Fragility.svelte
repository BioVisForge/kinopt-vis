<script lang="ts">
  /** Target control dominance: histogram of fragility (A4) and the most fragile targets (A5). */
  import { Plot, RectY, BarX, Text } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import { histogram } from '../common'
  import Loading from '../Loading.svelte'

  let { bundle, report, view }: PanelProps & { view: 'dist' | 'top' } = $props()
  let t = $state.raw<Table | null>(null)
  $effect(() => {
    bundle.table('target_fragility').then((x) => (t = x))
  })
  const rows = $derived.by(() => {
    if (!t) return []
    const P = str(t, 'protein'), S = str(t, 'psite'), F = num(t, 'fragility'), D = str(t, 'dominant_kinase'), N = num(t, 'n_kinases')
    return Array.from({ length: t.rows }, (_, i) => ({ site: bundle.names.site(P[i]!, S[i]), fragility: Number.isFinite(F[i]) ? F[i] : null, dominant: D[i] && bundle.names.protein(D[i]!), n: N[i] }))
  })
  const vals = $derived(rows.filter((r) => r.fragility !== null).map((r) => r.fragility!))
  const bins = $derived(histogram(vals, 35))
  const hist = $derived(bins.map((b) => ({ ...b, density: b.count / (vals.length * (b.x2 - b.x1)) })))
  const top = $derived(rows.filter((r) => r.fragility !== null).sort((a, b) => b.fragility! - a.fragility! || a.n - b.n).slice(0, 25).map((r) => ({ ...r, lbl: `${r.dominant} (n=${r.n})` })))
  $effect(() => {
    report.rows = rows.map((r) => ({ site: r.site, fragility: r.fragility, dominant_kinase: r.dominant, n_kinases: r.n }))
    report.notes = [view === 'dist' ? 'Fragility = overall share of the dominant kinase; near 1: a single-driver (fragile) site. Histogram with 35 bins as probability density, as the former app.' : 'The 25 most fragile sites, labelled with their dominant kinase and number of kinases (as the former script); x in [0, 1.05].']
  })
</script>

{#if !t}<Loading />{:else if view === 'dist'}
  <Plot height={220} grid x={{ label: 'Fragility (dominant share)' }} y={{ label: 'Density' }}>
    <RectY data={hist} x1="x1" x2="x2" y1={0} y2="density" fill="#9ecae1" stroke="white" />
  </Plot>
{:else}
  <Plot height={Math.max(140, 20 * top.length + 60)} grid x={{ label: 'Fragility (dominant share)', domain: [0, 1.05] }} y={{ type: 'band', label: '', domain: top.map((r) => r.site) }}>
    <BarX data={top} x="fragility" y="site" fill="#0072B2" />
    <Text data={top} x="fragility" y="site" text="lbl" dx={-4} textAnchor="end" fill="white" fontSize={10} />
  </Plot>
{/if}
