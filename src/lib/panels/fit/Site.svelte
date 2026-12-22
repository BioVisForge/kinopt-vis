<script lang="ts">
  /** Observed vs estimated per site with a residual strip (audit C1, B1). */
  import { untrack } from 'svelte'
  import { Plot, Line, Dot, RuleY } from '../../plot'
  import type { PanelProps } from '../types'
  import { loadSitePoints, currentSite, type SitePoint } from '../../derive/sites'
  import { symlogTicks } from '../common'
  import { app } from '../../ui/state.svelte'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let pts = $state.raw<SitePoint[] | null>(null)
  let scale = $state(ps.get<'symlog' | 'linear'>('scale', 'symlog'))
  let scope = $state(ps.get<'site' | 'protein'>('scope', 'site'))
  $effect(() => ps.set('scale', scale))
  $effect(() => ps.set('scope', scope))
  $effect(() => {
    loadSitePoints(bundle).then((p) => (pts = p))
  })
  const key = $derived(pts ? currentSite(pts, app.ctx.site) : '')
  const protein = $derived(pts?.find((p) => p.key === key)?.protein ?? '')
  const rows = $derived((pts ?? []).filter((p) => (scope === 'site' ? p.key === key : p.protein === protein)))
  const tmax = $derived(Math.max(1, ...rows.map((r) => r.time)))
  const x = $derived(scale === 'symlog' ? { type: 'symlog', ticks: symlogTicks(tmax), label: 'Time (min), symlog' } : { label: 'Time (min)' })
  $effect(() => {
    report.rows = rows.map((r) => ({ site: r.site, time: r.time, observed: r.obs, estimated: r.est, residual: r.resid }))
    report.notes = [`Residual = observed − estimated. Missing observations are gaps (never 0). Transform of this run: ${bundle.meta.modelVariant ?? '—'} (estimated values can be negative with "none").`]
  })
</script>

{#if !pts}<Loading />{:else}
  <label>Show <select bind:value={scope}><option value="site">selected site</option><option value="protein">all sites of {bundle.names.protein(protein)}</option></select></label>
  <label>Time axis <select bind:value={scale}><option value="symlog">symlog</option><option value="linear">linear</option></select></label>
  <Plot zoom="fit" height={260} grid {x} y={{ label: 'Level (as fitted)' }} color={{ legend: rows.some((r) => r.key !== key) }}>
    <Line data={rows.filter((r) => r.obs !== null)} x="time" y="obs" z="site" stroke={scope === 'site' ? 'var(--kov-ink)' : 'site'} strokeDasharray="5 3" />
    <Dot data={rows.filter((r) => r.obs !== null)} x="time" y="obs" fill={scope === 'site' ? 'var(--kov-ink)' : 'site'} symbol="square" r={3} />
    <Line data={rows.filter((r) => r.est !== null)} x="time" y="est" z="site" stroke={scope === 'site' ? '#0072B2' : 'site'} strokeWidth={2} />
  </Plot>
  <p class="legend">dashed with squares: observed · solid: estimated</p>
  <Plot height={130} grid {x} y={{ label: 'Residual' }}>
    <RuleY data={[0]} stroke="var(--kov-ink-2)" />
    <Dot data={rows.filter((r) => r.resid !== null)} x="time" y="resid" fill={scope === 'site' ? '#D55E00' : 'site'} r={3} />
  </Plot>
{/if}
<style>.legend { font-size: 0.75rem; color: var(--kov-ink-2); margin: 0; }</style>
