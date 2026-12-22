<script lang="ts">
  /** Kinase × time grid of a_k(t), diverging around 0 (kinase_activity). */
  import { Plot, Cell } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let t = $state.raw<Table | null>(null)
  $effect(() => {
    bundle.table('kinase_activity').then((x) => (t = x))
  })
  const cells = $derived.by(() => {
    if (!t) return []
    const K = str(t, 'kinase'), T = num(t, 'time'), A = num(t, 'activity')
    return Array.from({ length: t.rows }, (_, i) => ({ kinase: bundle.names.protein(K[i]!), t: String(T[i]), time: T[i], activity: A[i] })).filter((c) => Number.isFinite(c.activity))
  })
  const times = $derived([...new Set(cells.map((c) => c.time))].sort((a, b) => a - b).map(String))
  const kinases = $derived([...new Set(cells.map((c) => c.kinase))])
  const lim = $derived(Math.max(1e-12, ...cells.map((c) => Math.abs(c.activity))))
  $effect(() => {
    report.rows = cells.map((c) => ({ kinase: c.kinase, time: c.time, activity: c.activity }))
    report.notes = ['One cell per kinase and time point; diverging around 0 because β can be negative, so an activity can be too. Missing activities are empty cells.']
  })
</script>

{#if !t}<Loading />{:else}
  <Plot height={Math.min(800, 18 * kinases.length + 90)} x={{ type: 'band', label: 'Time (min)', domain: times }} y={{ type: 'band', label: '', domain: kinases }} color={{ type: 'diverging', scheme: 'rdbu', domain: [-lim, lim], pivot: 0, legend: true, label: 'a_k(t)' }}>
    <Cell data={cells} x="t" y="kinase" fill="activity" inset={0.5} />
  </Plot>
{/if}
