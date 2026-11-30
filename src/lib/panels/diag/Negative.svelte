<script lang="ts">
  /** Sites whose summed prediction goes negative (prediction_check; audit B13). */
  import { Plot, BarX, RuleX } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { bool, num, str } from '../../transforms/table'
  import { siteLabel } from '../common'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let t = $state.raw<Table | null>(null)
  $effect(() => {
    bundle.table('prediction_check').then((x) => (t = x))
  })
  const rows = $derived.by(() => {
    if (!t) return []
    const P = str(t, 'protein'), S = str(t, 'psite'), M = num(t, 'min_prediction'), N = num(t, 'negative_points'), G = bool(t, 'negative')
    return Array.from({ length: t.rows }, (_, i) => ({ site: siteLabel(P[i]!, S[i]), min: Number.isFinite(M[i]) ? M[i] : null, points: N[i], negative: G[i] === true }))
  })
  const shown = $derived([...rows].filter((r) => r.min !== null).sort((a, b) => Number(b.negative) - Number(a.negative) || a.min! - b.min!).slice(0, 60))
  $effect(() => {
    report.rows = rows.map((r) => ({ site: r.site, min_prediction: r.min, negative_points: r.points, negative: r.negative }))
    const n = rows.filter((r) => r.negative).length
    report.notes = [`${n} of ${rows.length} site(s) have a negative summed prediction (before the transform) at some time point; a negative phosphorylation level is not meaningful, so inspect them in Fit quality. Lowest minimum first; bars right of 0 are fine.`]
  })
</script>

{#if !t}<Loading />{:else}
  <Plot height={Math.max(140, 18 * shown.length + 50)} grid x={{ label: 'Smallest summed prediction' }} y={{ type: 'band', label: '', domain: shown.map((r) => r.site) }} color={{ scheme: { 'negative': '#D55E00', 'non-negative': '#0072B2' }, legend: true }}>
    <BarX data={shown} x="min" y="site" fill={(d: any) => (d.negative ? 'negative' : 'non-negative')} />
    <RuleX data={[0]} stroke="var(--kov-ink)" />
  </Plot>
{/if}
