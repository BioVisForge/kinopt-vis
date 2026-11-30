<script lang="ts">
  /** Site × time grid of observed, estimated or residual values (audit C15). Missing values are empty cells. */
  import { untrack } from 'svelte'
  import { Plot, Cell } from '../../plot'
  import type { PanelProps } from '../types'
  import { loadSitePoints, type SitePoint } from '../../derive/sites'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let pts = $state.raw<SitePoint[] | null>(null)
  let mode = $state(ps.get<'resid' | 'obs' | 'est'>('mode', 'resid'))
  let max = $state(ps.get('max', 80))
  $effect(() => ps.set('mode', mode))
  $effect(() => ps.set('max', max))
  $effect(() => {
    loadSitePoints(bundle).then((p) => (pts = p))
  })
  const LABEL = { resid: 'Residual (observed − estimated)', obs: 'Observed', est: 'Estimated' } as const
  const sites = $derived([...new Set((pts ?? []).map((p) => p.site))].slice(0, max))
  const times = $derived([...new Set((pts ?? []).map((p) => p.time))].sort((a, b) => a - b).map(String))
  const cells = $derived((pts ?? []).filter((p) => p[mode] !== null && sites.includes(p.site)).map((p) => ({ site: p.site, t: String(p.time), time: p.time, value: p[mode] as number })))
  const lim = $derived(Math.max(1e-12, ...cells.map((c) => Math.abs(c.value))))
  const color = $derived(
    mode === 'resid'
      ? { type: 'diverging', scheme: 'rdbu', domain: [-lim, lim], pivot: 0, legend: true, label: LABEL[mode] }
      : { scheme: 'viridis', legend: true, label: LABEL[mode] },
  )
  $effect(() => {
    report.rows = cells.map((c) => ({ site: c.site, time: c.time, [mode]: c.value }))
    report.notes = [`One cell per stored value; missing values are empty (never 0). Residuals use a diverging scale centred at 0 (blue: the fit is too high, red: too low). Columns are time points as categories. ${sites.length} of ${new Set((pts ?? []).map((p) => p.site)).size} sites shown.`]
  })
</script>

{#if !pts}<Loading />{:else}
  <label>Value <select bind:value={mode}>{#each Object.entries(LABEL) as [k, l]}<option value={k}>{l}</option>{/each}</select></label>
  <label>Sites <input type="number" min="5" max="1000" bind:value={max} style="width:5em" /></label>
  <Plot height={Math.min(900, 16 * sites.length + 90)} x={{ type: 'band', label: 'Time (min)', domain: times }} y={{ type: 'band', label: '', domain: sites }} {color}>
    <Cell data={cells} x="t" y="site" fill="value" inset={0.5} />
  </Plot>
{/if}
