<script lang="ts">
  /** Kinase × site grid of α (edge_weights); empty cell = no edge, never 0. */
  import { untrack } from 'svelte'
  import { Plot, Cell } from '../../plot'
  import type { PanelProps } from '../types'
  import { alphaRows, vertexClass, type AlphaRow } from './load'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report, mode = 'value' }: PanelProps & { mode?: 'value' | 'vertex' } = $props()
  const ps = usePanelState(untrack(() => bundle))
  let rows = $state.raw<AlphaRow[] | null>(null)
  let tol = $state(ps.get('tol', 1e-8))
  $effect(() => ps.set('tol', tol))
  $effect(() => {
    alphaRows(bundle).then((r) => (rows = r))
  })
  const sites = $derived([...new Set((rows ?? []).map((r) => r.site))])
  const kinases = $derived([...new Set((rows ?? []).map((r) => r.kinase))].sort())
  const cells = $derived((rows ?? []).filter((r) => Number.isFinite(r.alpha)).map((r) => ({ ...r, cls: vertexClass(r.alpha, tol) })))
  $effect(() => {
    report.rows = cells.map((c) => ({ site: c.site, kinase: c.kinase, alpha: c.alpha, ...(mode === 'vertex' ? { class: c.cls } : {}) }))
    if (mode === 'vertex') {
      const n0 = cells.filter((c) => c.cls === 'α = 0').length, n1 = cells.filter((c) => c.cls === 'α = 1').length
      report.notes = [`α at a vertex of the simplex (within ${tol}): ${n0} edge(s) at α = 0, ${n1} at α = 1, ${cells.length - n0 - n1} interior. Many α = 0 edges mean the optimum sits on the boundary (a vertex solution); a site with one kinase always has α = 1. Empty cells: no edge.`]
    } else report.notes = ['α of every kinase → site edge; empty cells have no edge (not α = 0).']
  })
</script>

{#if !rows}<Loading />{:else}
  {#if mode === 'vertex'}<label>Tolerance <select bind:value={tol}>{#each [1e-12, 1e-10, 1e-8, 1e-6, 1e-4] as v}<option value={v}>{v}</option>{/each}</select></label>{/if}
  <Plot height={Math.min(900, 18 * sites.length + 100)} x={{ type: 'band', label: 'Kinase', domain: kinases, tickRotate: kinases.length > 12 ? -45 : 0 }} y={{ type: 'band', label: '', domain: sites }}
    color={mode === 'vertex' ? { scheme: { 'α = 0': '#999999', interior: '#56B4E9', 'α = 1': '#0072B2' }, legend: true } : { scheme: 'viridis', domain: [0, 1], legend: true, label: 'α' }}>
    <Cell data={cells} x="kinase" y="site" fill={mode === 'vertex' ? 'cls' : 'alpha'} inset={0.5} />
  </Plot>
{/if}
