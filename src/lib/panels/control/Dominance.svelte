<script lang="ts">
  /** Dominant kinase per site and time window and its share (target_dominance; former CSV). */
  import { Plot, Cell, Text } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import { siteLabel } from '../common'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let t = $state.raw<Table | null>(null)
  $effect(() => {
    bundle.table('target_dominance').then((x) => (t = x))
  })
  const cells = $derived.by(() => {
    if (!t) return []
    const P = str(t, 'protein'), S = str(t, 'psite'), W = str(t, 'window'), D = str(t, 'dominant_kinase'), SH = num(t, 'share')
    return Array.from({ length: t.rows }, (_, i) => ({ site: siteLabel(P[i]!, S[i]), window: W[i]!, kinase: D[i], share: Number.isFinite(SH[i]) ? SH[i] : null }))
  })
  const sites = $derived([...new Set(cells.map((c) => c.site))].slice(0, 120))
  $effect(() => {
    report.rows = cells
    const n = bundle.meta.config.time_points
    report.notes = [`Share of the dominant kinase in |contribution|: overall = Σ_t|c_kt| / Σ_k Σ_t|c_kt|; per window, the mean per-time share. Windows: early = first 4 time points, late = last 4, mid = the rest${Array.isArray(n) ? ` (of ${n.length})` : ''}. Cell label: the dominant kinase.`]
  })
</script>

{#if !t}<Loading />{:else}
  <Plot height={Math.min(900, 22 * sites.length + 90)} x={{ type: 'band', label: 'Window', domain: ['overall', 'early', 'mid', 'late'] }} y={{ type: 'band', label: '', domain: sites }} color={{ scheme: 'viridis', domain: [0, 1], legend: true, label: 'share of the dominant kinase' }}>
    <Cell data={cells.filter((c) => c.share !== null && sites.includes(c.site))} x="window" y="site" fill="share" inset={0.5} />
    <Text data={cells.filter((c) => c.kinase && sites.includes(c.site))} x="window" y="site" text="kinase" fill={(d: any) => (d.share > 0.6 ? 'black' : 'white')} fontSize={10} />
  </Plot>
{/if}
