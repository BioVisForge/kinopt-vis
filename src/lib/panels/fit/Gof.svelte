<script lang="ts">
  /** Observed vs estimated, all points, with KinOpt's goodnessoffit bands (audit C7, N5). */
  import { Plot, Dot, Line, Text, Brush, Rect } from '../../plot'
  import type { PanelProps } from '../types'
  import { loadSitePoints, type SitePoint } from '../../derive/sites'
  import { stdBandOffsets } from '../../transforms/gof'
  import { fmt, CANVAS_MIN, BRUSH_SETTLE_MS } from '../common'
  import { app } from '../../ui/state.svelte'
  import Selection from '../shared/Selection.svelte'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let all = $state.raw<SitePoint[] | null>(null)
  $effect(() => {
    loadSitePoints(bundle).then((p) => (all = p))
  })
  const pts = $derived((all ?? []).filter((p) => p.obs !== null && p.est !== null).map((p) => ({ ...p, selected: p.key === app.ctx.site ? 'selected site' : 'other sites' })))
  const off = $derived(stdBandOffsets(pts.map((p) => p.obs!)))
  const lo = $derived(Math.min(...pts.map((p) => Math.min(p.obs!, p.est!))))
  const hi = $derived(Math.max(...pts.map((p) => Math.max(p.obs!, p.est!))))
  const lines = $derived.by(() => {
    const L = (k: string, o: number) => [{ x: lo, y: lo + o, k }, { x: hi, y: hi + o, k }]
    return [...L('identity', 0), ...L('+95', off.d95), ...L('-95', -off.d95), ...L('+99', off.d99), ...L('-99', -off.d99)]
  })
  // goodnessoffit labels each protein once, at its first point outside ±1.96σ
  const labels = $derived.by(() => {
    const seen = new Set<string>()
    return pts.filter((p) => Math.abs(p.est! - p.obs!) > off.d95 && !seen.has(p.protein) && (seen.add(p.protein), true))
  })
  let brush = $state({ enabled: false } as { enabled: boolean; x1?: number; x2?: number; y1?: number; y2?: number })
  let settled = $state.raw<typeof brush>({ enabled: false })
  $effect(() => {
    const b = { ...brush }
    if (!b.enabled) return void (settled = b)
    const id = setTimeout(() => (settled = b), BRUSH_SETTLE_MS)
    return () => clearTimeout(id)
  })
  const chosen = $derived(settled.enabled ? pts.filter((p) => p.obs! >= settled.x1! && p.obs! <= settled.x2! && p.est! >= settled.y1! && p.est! <= settled.y2!) : [])
  $effect(() => {
    report.rows = pts.map((p) => ({ site: p.site, time: p.time, observed: p.obs, estimated: p.est, outside95: Math.abs(p.est! - p.obs!) > off.d95 }))
    report.notes = [`Bands: ±1.96 and ±2.576 × std of all observed values (std = ${fmt(off.std, 4)}, ddof 0), as KinOpt's goodnessoffit draws them: the spread of the observations, not of the residuals. Each protein is labelled once, at its first point outside the 95 % band.`]
  })
</script>

{#if !all}<Loading />{:else}
  <Plot zoom height={380} grid inset={6} aspectRatio={1} x={{ label: 'Observed' }} y={{ label: 'Estimated' }} color={{ legend: true, scheme: { 'selected site': '#D55E00', 'other sites': '#0072B2' } }}>
    <Line data={lines} x="x" y="y" z="k" stroke={(d: any) => (d.k === 'identity' ? '#555' : d.k.includes('95') ? '#d62728' : '#888')} strokeDasharray={(d: any) => (d.k === 'identity' ? 'none' : d.k.includes('95') ? '5 3' : '1 3')} />
    <Dot canvas={pts.length > CANVAS_MIN} data={pts} x="obs" y="est" fill="selected" r={3} opacity={0.75} />
    <Text data={labels} x="obs" y="est" text={(d: any) => bundle.names.protein(d.protein)} dy={-9} fontSize={9} />
    {#if brush.enabled}<Rect {...brush} opacity={0.08} />{/if}
    <Brush bind:brush constrainToDomain stroke={false} />
  </Plot>
  <p class="legend">grey: identity · red dashed: ±1.96σ · grey dotted: ±2.576σ (σ = std of observed)</p>
  <Selection ids={chosen.map((p) => `${p.site}@${p.time}`)} label="points in brush" name="gof_selection" />
{/if}
<style>.legend { font-size: 0.75rem; color: var(--kov-ink-2); margin: 0; }</style>
