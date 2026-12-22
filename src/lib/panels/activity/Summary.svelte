<script lang="ts">
  /** Kinase activity summary (former CSV kinopt_latent_kinase_activity_summary.csv): |AUC| of a_k, β at bounds. */
  import { untrack } from 'svelte'
  import { Plot, BarX } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { rows as tableRows, str } from '../../transforms/table'
  import { SEL } from '../common'
  import { app } from '../../ui/state.svelte'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let t = $state.raw<Table | null>(null)
  let metric = $state(ps.get<'latent_auc_abs' | 'latent_peak_abs' | 'frac_beta_at_bound'>('metric', 'latent_auc_abs'))
  $effect(() => ps.set('metric', metric))
  $effect(() => {
    bundle.table('kinase_activity_summary').then((x) => (t = x))
  })
  const all = $derived((t ? tableRows(t) : []) as Record<string, unknown>[])
  const shown = $derived([...all].filter((r) => r[metric] !== null).sort((a, b) => (b[metric] as number) - (a[metric] as number)).slice(0, 40).map((r) => ({ ...r, kinase: bundle.names.protein(String(r.kinase)), sel: r.kinase === app.ctx.kinase ? 'selected' : 'other' })))
  const LABEL = { latent_auc_abs: '|AUC| of the activity (normalised time)', latent_peak_abs: 'Peak |activity|', frac_beta_at_bound: 'Fraction of β at a bound' } as const
  $effect(() => {
    report.rows = all.map((r) => ({ ...r, kinase: bundle.names.protein(String(r.kinase)) }))
    report.notes = [`Per kinase: β components, how many at a bound, the component with the largest share and the activity’s |AUC| and peak (the former activity-summary CSV, in full in the data view). ${t ? str(t, 'kinase').length : 0} kinases.`]
  })
</script>

{#if !t}<Loading />{:else}
  <label>Show <select bind:value={metric}>{#each Object.entries(LABEL) as [k, l]}<option value={k}>{l}</option>{/each}</select></label>
  <Plot height={Math.max(140, 18 * shown.length + 50)} grid x={{ label: LABEL[metric] }} y={{ type: 'band', label: '', domain: shown.map((r) => r.kinase) }} color={{ scheme: { selected: SEL.selected, other: SEL.other } }}>
    <BarX data={shown} x={metric} y="kinase" fill="sel" />
  </Plot>
{/if}
