<script lang="ts">
  /** Per-site residual profile: signed sum over time and RMSE, sorted (audit C18). */
  import { untrack } from 'svelte'
  import { Plot, BarX, RuleX } from '../../plot'
  import type { PanelProps } from '../types'
  import { loadSitePoints, siteFits, type SitePoint } from '../../derive/sites'
  import { app } from '../../ui/state.svelte'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let pts = $state.raw<SitePoint[] | null>(null)
  let metric = $state(ps.get<'residSum' | 'rmse'>('metric', 'residSum'))
  let top = $state(ps.get('top', 40))
  $effect(() => ps.set('metric', metric))
  $effect(() => ps.set('top', top))
  $effect(() => {
    loadSitePoints(bundle).then((p) => (pts = p))
  })
  const fits = $derived(siteFits(pts ?? []))
  const rows = $derived([...fits].sort((a, b) => b[metric] - a[metric]).slice(0, top).map((f) => ({ ...f, sel: f.key === app.ctx.site ? 'selected site' : 'other' })))
  $effect(() => {
    report.rows = fits.map((f) => ({ site: f.site, n: f.n, residual_sum: f.residSum, rmse: f.rmse, sse: f.sse }))
    report.notes = [`Signed sum of observed − estimated over time (positive: the fit is too low) or RMSE, per site, sorted; ${Math.min(top, fits.length)} of ${fits.length} sites shown. Click a site in the context bar to highlight it.`]
  })
</script>

{#if !pts}<Loading />{:else}
  <label>Show <select bind:value={metric}><option value="residSum">signed residual sum</option><option value="rmse">RMSE</option></select></label>
  <label>Sites <input type="number" min="5" max="500" bind:value={top} style="width:5em" /></label>
  <Plot height={Math.max(140, 18 * rows.length + 50)} grid x={{ label: metric === 'rmse' ? 'RMSE' : 'Σ (observed − estimated)' }} y={{ type: 'band', label: '', domain: rows.map((r) => r.site) }} color={{ scheme: { 'selected site': '#D55E00', 'other': '#0072B2' } }}>
    <BarX data={rows} x={metric} y="site" fill="sel" />
    <RuleX data={[0]} stroke="var(--kov-ink-2)" />
  </Plot>
{/if}
