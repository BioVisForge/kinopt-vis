<script lang="ts">
  /** R² and RMSE per site (audit B3): which sites are fitted well or badly. */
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
  let top = $state(ps.get('top', 40))
  $effect(() => ps.set('top', top))
  $effect(() => {
    loadSitePoints(bundle).then((p) => (pts = p))
  })
  const fits = $derived(siteFits(pts ?? []))
  const byR2 = $derived([...fits].filter((f) => f.r2 !== null).sort((a, b) => a.r2! - b.r2!).slice(0, top).map((f) => ({ ...f, sel: f.key === app.ctx.site ? 'selected site' : 'other' })))
  const noR2 = $derived(fits.filter((f) => f.r2 === null).length)
  $effect(() => {
    report.rows = fits.map((f) => ({ site: f.site, n: f.n, r2: f.r2, rmse: f.rmse, sse: f.sse }))
    report.notes = [
      `R² = 1 − SS_res / SS_tot of each site’s observed values (the definition of KinOpt’s “R-squared” metric), worst first; it is negative when the fit is worse than the site’s mean. ${noR2 ? `${noR2} site(s) with constant observations have no R².` : ''}`.trim(),
    ]
  })
</script>

{#if !pts}<Loading />{:else}
  <label>Sites <input type="number" min="5" max="500" bind:value={top} style="width:5em" /></label>
  <div class="two">
    <Plot height={Math.max(140, 18 * byR2.length + 50)} grid x={{ label: 'R² (1 − SS_res/SS_tot)' }} y={{ type: 'band', label: '', domain: byR2.map((r) => r.site) }} color={{ scheme: { 'selected site': '#D55E00', 'other': '#0072B2' } }}>
      <BarX data={byR2} x="r2" y="site" fill="sel" />
      <RuleX data={[0, 1]} stroke="var(--kov-ink-2)" strokeDasharray="3 3" />
    </Plot>
    <Plot height={Math.max(140, 18 * byR2.length + 50)} grid x={{ label: 'RMSE' }} y={{ type: 'band', label: '', domain: byR2.map((r) => r.site) }} color={{ scheme: { 'selected site': '#D55E00', 'other': '#0072B2' } }}>
      <BarX data={byR2} x="rmse" y="site" fill="sel" />
    </Plot>
  </div>
{/if}
<style>.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }</style>
