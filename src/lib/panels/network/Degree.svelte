<script lang="ts">
  /** Degree distribution of the network's kinase and target nodes (network_nodes; Insights pattern). */
  import { Plot, RectY } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let t = $state.raw<Table | null>(null)
  $effect(() => {
    bundle.table('network_nodes').then((x) => (t = x))
  })
  const rows = $derived.by(() => {
    if (!t) return []
    const N = str(t, 'node'), K = str(t, 'kind'), D = num(t, 'degree')
    return Array.from({ length: t.rows }, (_, i) => ({ node: N[i]!, kind: K[i]!, degree: D[i] }))
  })
  const bars = $derived.by(() => {
    const out: { kind: string; degree: number; count: number; x1: number; x2: number }[] = []
    for (const kind of ['kinase', 'target']) {
      const ds = rows.filter((r) => r.kind === kind).map((r) => r.degree)
      for (const d of [...new Set(ds)].sort((a, b) => a - b)) out.push({ kind, degree: d, count: ds.filter((x) => x === d).length, x1: d - 0.4, x2: d + 0.4 })
    }
    return out
  })
  $effect(() => {
    report.rows = rows.map((r) => ({ ...r, node: bundle.names.text(r.node), ...bundle.names.idColumn(r.node) }))
    report.notes = ['Number of edges per node: targets per kinase and kinases per target (network_nodes.degree).']
  })
</script>

{#if !t}<Loading />{:else}
  <Plot height={220} grid fx={{ label: '' }} x={{ label: 'Degree', ticks: [...new Set(bars.map((b) => b.degree))], tickFormat: (d: number) => String(d) }} y={{ label: 'Nodes' }} color={{ scheme: { kinase: '#56B4E9', target: '#E69F00' }, legend: true }}>
    <RectY data={bars} x1="x1" x2="x2" y1={0} y2="count" fx="kind" fill="kind" />
  </Plot>
{/if}
