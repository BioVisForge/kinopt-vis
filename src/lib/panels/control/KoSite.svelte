<script lang="ts">
  /** Knockout effects of the selected site, sorted (the former app's side table). */
  import { Plot, BarX, RuleX } from '../../plot'
  import type { PanelProps } from '../types'
  import { koRows, SIGN_NOTE, type Ko } from './ko'
  import { app } from '../../ui/state.svelte'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let rows = $state.raw<Ko[] | null>(null)
  $effect(() => {
    koRows(bundle).then((r) => (rows = r))
  })
  const site = $derived((rows ?? []).filter((r) => r.key === app.ctx.site).sort((a, b) => (b.dAuc ?? -Infinity) - (a.dAuc ?? -Infinity)))
  $effect(() => {
    report.rows = site.map((r) => ({ site: r.site, kinase: r.kinase, baseline_auc_abs: r.baseline, knockout_auc_abs: r.knockout, delta_auc_abs: r.dAuc, delta_peak_abs: r.dPeak, ko_rank_site: r.rank }))
    report.notes = [`${SIGN_NOTE} Knockouts of the site chosen in the context bar, largest ΔAUC first (α renormalised over the remaining kinases).`]
  })
</script>

{#if !rows}<Loading />{:else}
  <Plot height={Math.max(120, 26 * site.length + 60)} grid x={{ label: 'ΔAUC (baseline − knockout)' }} y={{ type: 'band', label: '', domain: site.map((r) => r.kinase) }} color={{ scheme: { activating: '#009E73', suppressing: '#D55E00' }, legend: true }}>
    <BarX data={site.filter((r) => r.dAuc !== null)} x="dAuc" y="kinase" fill={(r: any) => (r.dAuc >= 0 ? 'activating' : 'suppressing')} />
    <RuleX data={[0]} stroke="var(--kov-ink)" />
  </Plot>
{/if}
