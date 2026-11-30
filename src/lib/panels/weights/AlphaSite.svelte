<script lang="ts">
  /** α composition of each site: stacked shares (Σ_k α = 1), sorted by the dominant share (audit C14, B4). */
  import { untrack } from 'svelte'
  import { Plot, BarX } from '../../plot'
  import type { PanelProps } from '../types'
  import { alphaRows, type AlphaRow } from './load'
  import { app } from '../../ui/state.svelte'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let rows = $state.raw<AlphaRow[] | null>(null)
  let top = $state(ps.get('top', 40))
  $effect(() => ps.set('top', top))
  $effect(() => {
    alphaRows(bundle).then((r) => (rows = r))
  })
  const sites = $derived.by(() => {
    const by = new Map<string, AlphaRow[]>()
    for (const r of rows ?? []) (by.get(r.site) ?? by.set(r.site, []).get(r.site)!).push(r)
    return [...by.entries()].map(([site, rs]) => ({ site, key: rs[0].key, max: Math.max(...rs.map((r) => r.alpha)), sum: rs.reduce((s, r) => s + r.alpha, 0) })).sort((a, b) => b.max - a.max)
  })
  const shown = $derived(new Set(sites.slice(0, top).map((s) => s.site)))
  const data = $derived((rows ?? []).filter((r) => shown.has(r.site) && Number.isFinite(r.alpha)))
  const label = (s: { site: string; key: string }) => (s.key === app.ctx.site ? `▶ ${s.site}` : s.site)
  $effect(() => {
    report.rows = (rows ?? []).map((r) => ({ site: r.site, kinase: r.kinase, alpha: r.alpha }))
    const off = sites.filter((s) => Math.abs(s.sum - 1) > 1e-6)
    report.notes = [`Each bar is one site; segments are its kinases’ α, which sum to 1. Sorted by the largest share (single-driver sites first); ${Math.min(top, sites.length)} of ${sites.length} sites.${off.length ? ` Σα differs from 1 by more than 1e-6 at: ${off.map((s) => s.site).join(', ')}.` : ''}`]
  })
</script>

{#if !rows}<Loading />{:else}
  <label>Sites <input type="number" min="5" max="500" bind:value={top} style="width:5em" /></label>
  <Plot height={Math.max(140, 20 * shown.size + 60)} grid x={{ label: 'α (stacked, Σ = 1)', domain: [0, 1] }} y={{ type: 'band', label: '', domain: sites.slice(0, top).map(label) }} color={{ legend: true }}>
    <BarX data={data.map((r) => ({ ...r, y: label(sites.find((s) => s.site === r.site)!) }))} x="alpha" y="y" fill="kinase" stroke="white" strokeWidth={0.5} />
  </Plot>
{/if}
