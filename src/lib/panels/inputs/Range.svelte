<script lang="ts">
  /** Range and mean of the observed values per site (audit C21). */
  import { Plot, RuleX, Dot } from '../../plot'
  import type { PanelProps } from '../types'
  import { loadSitePoints, type SitePoint } from '../../derive/sites'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let pts = $state.raw<SitePoint[] | null>(null)
  $effect(() => {
    loadSitePoints(bundle).then((p) => (pts = p))
  })
  const rows = $derived.by(() => {
    const by = new Map<string, number[]>()
    const missing = new Map<string, number>()
    for (const p of pts ?? []) {
      if (p.obs === null) missing.set(p.site, (missing.get(p.site) ?? 0) + 1)
      else (by.get(p.site) ?? by.set(p.site, []).get(p.site)!).push(p.obs)
    }
    return [...by.entries()].map(([site, v]) => ({ site, min: Math.min(...v), max: Math.max(...v), mean: v.reduce((s, x) => s + x, 0) / v.length, n: v.length, missing: missing.get(site) ?? 0 })).sort((a, b) => a.mean - b.mean)
  })
  $effect(() => {
    report.rows = rows
    report.notes = ['Min–max of the observed values per site with the mean (dot), sorted by the mean, as KinOpt’s observed-range plot (per site instead of averaged per protein). Missing points are counted in the data view.']
  })
</script>

{#if !pts}<Loading />{:else}
  <Plot height={260} grid x={{ type: 'band', label: '', domain: rows.map((r) => r.site), tickRotate: -40 }} y={{ label: 'Observed level' }} marginBottom={80}>
    <RuleX data={rows} x="site" y1="min" y2="max" stroke="#9ecae1" strokeWidth={8} />
    <Dot data={rows} x="site" y="mean" fill="#0072B2" r={4} />
  </Plot>
{/if}
