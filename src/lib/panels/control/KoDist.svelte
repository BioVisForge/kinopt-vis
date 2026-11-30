<script lang="ts">
  /** Distribution of knockout effects ΔAUC (A7 / S7). */
  import { Plot, RectY, RuleX } from '../../plot'
  import type { PanelProps } from '../types'
  import { histogram } from '../common'
  import { koRows, SIGN_NOTE, type Ko } from './ko'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let rows = $state.raw<Ko[] | null>(null)
  $effect(() => {
    koRows(bundle).then((r) => (rows = r))
  })
  const vals = $derived((rows ?? []).filter((r) => r.dAuc !== null).map((r) => r.dAuc!))
  const hist = $derived(histogram(vals, 45).map((b) => ({ ...b, density: b.count / (vals.length * (b.x2 - b.x1)) })))
  $effect(() => {
    report.rows = (rows ?? []).map((r) => ({ site: r.site, kinase: r.kinase, delta_auc_abs: r.dAuc }))
    report.notes = [`${SIGN_NOTE} 45 bins, density; ${vals.filter((x) => x > 0).length} activating and ${vals.filter((x) => x < 0).length} suppressing edges.`]
  })
</script>

{#if !rows}<Loading />{:else}
  <Plot height={220} grid x={{ label: '← suppressing · ΔAUC · activating →' }} y={{ label: 'Density' }}>
    <RectY data={hist} x1="x1" x2="x2" y1={0} y2="density" fill="#9ecae1" stroke="white" />
    <RuleX data={[0]} stroke="var(--kov-ink)" />
  </Plot>
{/if}
